import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { env } from "../config/env.js";

const BACKEND_ROOT = fileURLToPath(new URL("../../", import.meta.url));
const STORAGE_KEY_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(glb|gltf)$/;

export class ModelStorageError extends Error {
  constructor(
    message = "We couldn't access model storage just now. Please try again in a moment.",
    { status = 503, code = "MODEL_STORAGE_UNAVAILABLE", cause } = {},
  ) {
    super(message);
    this.name = "ModelStorageError";
    this.status = status;
    this.code = code;
    this.expose = true;
    if (cause) this.cause = cause;
  }
}

export function createStorageKey(format) {
  if (format !== "glb" && format !== "gltf") {
    throw new TypeError("Unsupported model storage format.");
  }
  return `${crypto.randomUUID()}.${format}`;
}

export function assertSafeStorageKey(key) {
  if (typeof key !== "string" || !STORAGE_KEY_PATTERN.test(key)) {
    throw new ModelStorageError("The stored model reference is invalid.", {
      status: 500,
      code: "INVALID_STORAGE_KEY",
    });
  }
  return key;
}

class LocalModelStorage {
  constructor(rootDirectory) {
    this.provider = "local";
    this.rootDirectory = rootDirectory;
  }

  resolvePath(key) {
    assertSafeStorageKey(key);
    const target = path.resolve(this.rootDirectory, key);
    const relative = path.relative(this.rootDirectory, target);
    if (
      !relative ||
      relative.startsWith("..") ||
      path.isAbsolute(relative) ||
      relative !== key
    ) {
      throw new ModelStorageError("The stored model reference is invalid.", {
        status: 500,
        code: "INVALID_STORAGE_KEY",
      });
    }
    return target;
  }

  async ensureRoot() {
    await fs.mkdir(this.rootDirectory, { recursive: true });
    const stats = await fs.stat(this.rootDirectory);
    if (!stats.isDirectory()) {
      throw new Error("Configured model storage path is not a directory.");
    }
  }

  async save({ key, buffer }) {
    const target = this.resolvePath(key);
    const temporary = `${target}.${crypto.randomUUID()}.tmp`;

    try {
      await this.ensureRoot();
      await fs.writeFile(temporary, buffer, { flag: "wx" });
      await fs.rename(temporary, target);
    } catch (error) {
      await fs.unlink(temporary).catch(() => {});
      throw new ModelStorageError(undefined, { cause: error });
    }
  }

  async read(key) {
    const target = this.resolvePath(key);
    try {
      return await fs.readFile(target);
    } catch (error) {
      if (error?.code === "ENOENT") {
        throw new ModelStorageError("This model file is no longer available.", {
          status: 404,
          code: "MODEL_FILE_MISSING",
          cause: error,
        });
      }
      throw new ModelStorageError(undefined, { cause: error });
    }
  }

  async remove(key) {
    const target = this.resolvePath(key);
    try {
      await fs.unlink(target);
    } catch (error) {
      if (error?.code === "ENOENT") return;
      throw new ModelStorageError(undefined, { cause: error });
    }
  }
}

class S3ModelStorage {
  constructor(config) {
    if (!config.bucket || !config.region) {
      throw new Error(
        "MODEL_STORAGE_DRIVER=s3 requires MODEL_S3_BUCKET and MODEL_S3_REGION to be configured.",
      );
    }
    if (
      (config.accessKeyId && !config.secretAccessKey) ||
      (!config.accessKeyId && config.secretAccessKey)
    ) {
      throw new Error(
        "MODEL_S3_ACCESS_KEY_ID and MODEL_S3_SECRET_ACCESS_KEY must be provided together.",
      );
    }

    this.provider = "s3";
    this.bucket = config.bucket;
    this.prefix = config.prefix.replace(/^\/+|\/+$/g, "");

    const clientConfig = {
      region: config.region,
      forcePathStyle: Boolean(config.forcePathStyle),
    };
    if (config.endpoint) clientConfig.endpoint = config.endpoint;
    if (config.accessKeyId) {
      clientConfig.credentials = {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      };
    }
    this.client = new S3Client(clientConfig);
  }

  objectKey(key) {
    assertSafeStorageKey(key);
    return this.prefix ? `${this.prefix}/${key}` : key;
  }

  async save({ key, buffer, contentType }) {
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: this.objectKey(key),
          Body: buffer,
          ContentType: contentType ?? "application/octet-stream",
          CacheControl: "private, no-store",
        }),
      );
    } catch (error) {
      throw new ModelStorageError(undefined, { cause: error });
    }
  }

  async read(key) {
    try {
      const output = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: this.objectKey(key),
        }),
      );
      if (!output.Body) throw new Error("Object storage returned an empty body.");
      return Buffer.from(await output.Body.transformToByteArray());
    } catch (error) {
      if (
        error?.name === "NoSuchKey" ||
        error?.name === "NotFound" ||
        error?.$metadata?.httpStatusCode === 404
      ) {
        throw new ModelStorageError("This model file is no longer available.", {
          status: 404,
          code: "MODEL_FILE_MISSING",
          cause: error,
        });
      }
      throw new ModelStorageError(undefined, { cause: error });
    }
  }

  async remove(key) {
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: this.objectKey(key),
        }),
      );
    } catch (error) {
      if (
        error?.name === "NoSuchKey" ||
        error?.name === "NotFound" ||
        error?.$metadata?.httpStatusCode === 404
      ) {
        return;
      }
      throw new ModelStorageError(undefined, { cause: error });
    }
  }
}

export function createModelStorage(config = env) {
  if (config.modelStorageDriver === "s3") {
    return new S3ModelStorage(config.modelStorageS3);
  }

  const configuredDirectory = config.modelStorageLocalDir;
  const rootDirectory = configuredDirectory
    ? path.resolve(BACKEND_ROOT, configuredDirectory)
    : path.join(BACKEND_ROOT, "storage", "models");

  return new LocalModelStorage(rootDirectory);
}

export const modelStorage = createModelStorage();
