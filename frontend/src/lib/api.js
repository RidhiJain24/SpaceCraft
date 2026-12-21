const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");
const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

let csrfToken = null;
let csrfRequest = null;

export class ApiError extends Error {
  constructor(
    message,
    {
      status = 0,
      code = null,
      errors = null,
      conflict = null,
      retryAfterSeconds = null,
      details = null,
    } = {},
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.errors = errors;
    this.conflict = conflict;
    this.retryAfterSeconds = retryAfterSeconds;
    this.details = details;
  }
}

function resetCsrfToken() {
  csrfToken = null;
}

async function ensureCsrfToken() {
  if (csrfToken) return csrfToken;

  if (!csrfRequest) {
    csrfRequest = (async () => {
      let response;
      try {
        response = await fetch(`${API_BASE_URL}/api/auth/csrf`, {
          method: "GET",
          credentials: "include",
          headers: { Accept: "application/json" },
        });
      } catch {
        throw new ApiError("We couldn't reach the studio. Check your connection and try again.", {
          code: "NETWORK_ERROR",
        });
      }

      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.csrfToken) {
        throw new ApiError(
          "We couldn't start a secure session. Please refresh the page and try again.",
          { status: response.status, code: "CSRF_UNAVAILABLE" },
        );
      }

      csrfToken = data.csrfToken;
      return csrfToken;
    })().finally(() => {
      csrfRequest = null;
    });
  }

  return csrfRequest;
}

async function apiRequest(path, options = {}) {
  const {
    method = "GET",
    body,
    headers = {},
    signal,
    skipAuthEvent = false,
    retryCsrf = true,
  } = options;

  const upperMethod = method.toUpperCase();
  const requestHeaders = { Accept: "application/json", ...headers };
  let payload;

  if (body !== undefined) {
    requestHeaders["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }

  if (MUTATING_METHODS.has(upperMethod)) {
    requestHeaders["X-CSRF-Token"] = await ensureCsrfToken();
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: upperMethod,
      headers: requestHeaders,
      body: payload,
      credentials: "include",
      signal,
    });
  } catch {
    throw new ApiError("We couldn't reach the studio. Check your connection and try again.", {
      code: "NETWORK_ERROR",
    });
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (
      response.status === 403 &&
      data?.code === "CSRF_INVALID" &&
      MUTATING_METHODS.has(upperMethod) &&
      retryCsrf
    ) {
      resetCsrfToken();
      return apiRequest(path, { ...options, retryCsrf: false });
    }

    if (response.status === 401 && !skipAuthEvent) {
      window.dispatchEvent(new CustomEvent("spacecraft:unauthorized"));
    }

    throw new ApiError(data?.message || "Something went wrong. Please try again.", {
      status: response.status,
      code: data?.code ?? null,
      errors: data?.errors ?? null,
      conflict: data?.conflict ?? null,
      retryAfterSeconds:
        data?.retryAfterSeconds ?? data?.retryAfter ?? null,
      details: data,
    });
  }

  return data;
}

export const authApi = {
  register(payload) {
    return apiRequest("/api/auth/register", {
      method: "POST",
      body: payload,
      skipAuthEvent: true,
    });
  },

  login(payload) {
    return apiRequest("/api/auth/login", {
      method: "POST",
      body: payload,
      skipAuthEvent: true,
    });
  },

  me() {
    return apiRequest("/api/auth/me", { skipAuthEvent: true });
  },

  async logout() {
    try {
      return await apiRequest("/api/auth/logout", {
        method: "POST",
        skipAuthEvent: true,
      });
    } finally {
      resetCsrfToken();
    }
  },
};

export const designsApi = {
  list() {
    return apiRequest("/api/designs");
  },

  create(payload) {
    return apiRequest("/api/designs", { method: "POST", body: payload });
  },

  get(id) {
    return apiRequest(`/api/designs/${encodeURIComponent(id)}`);
  },

  update(id, payload, options = {}) {
    return apiRequest(`/api/designs/${encodeURIComponent(id)}`, {
      ...options,
      method: "PATCH",
      body: payload,
    });
  },

  remove(id) {
    return apiRequest(`/api/designs/${encodeURIComponent(id)}`, { method: "DELETE" });
  },
};

function parseJsonResponse(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function uploadModelRequest(file, { name = "", onProgress, signal } = {}) {
  const initialToken = await ensureCsrfToken();

  function send(token) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      let settled = false;

      const cleanup = () => {
        if (signal) signal.removeEventListener("abort", handleAbort);
      };

      const finish = (callback, value) => {
        if (settled) return;
        settled = true;
        cleanup();
        callback(value);
      };

      const handleAbort = () => {
        xhr.abort();
      };

      xhr.open("POST", `${API_BASE_URL}/api/models`, true);
      xhr.withCredentials = true;
      xhr.setRequestHeader("Accept", "application/json");
      xhr.setRequestHeader("X-CSRF-Token", token);

      xhr.upload.onprogress = (event) => {
        if (!event.lengthComputable) return;
        onProgress?.({
          loaded: event.loaded,
          total: event.total,
          percent: Math.min(100, Math.round((event.loaded / event.total) * 100)),
        });
      };

      xhr.onload = () => {
        const data = parseJsonResponse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          onProgress?.({
            loaded: file.size,
            total: file.size,
            percent: 100,
          });
          finish(resolve, data);
          return;
        }
        finish(
          reject,
          new ApiError(data?.message || "Something went wrong. Please try again.", {
            status: xhr.status,
            code: data?.code ?? null,
            errors: data?.errors ?? null,
          }),
        );
      };

      xhr.onerror = () => {
        finish(
          reject,
          new ApiError("We couldn't reach the studio. Check your connection and try again.", {
            code: "NETWORK_ERROR",
          }),
        );
      };

      xhr.onabort = () => {
        finish(
          reject,
          new ApiError("Upload cancelled.", {
            status: 0,
            code: "UPLOAD_ABORTED",
          }),
        );
      };

      if (signal) {
        if (signal.aborted) {
          finish(
            reject,
            new ApiError("Upload cancelled.", { status: 0, code: "UPLOAD_ABORTED" }),
          );
          return;
        }
        signal.addEventListener("abort", handleAbort, { once: true });
      }

      const form = new FormData();
      form.append("model", file, file.name);
      if (name && name.trim()) form.append("name", name.trim());
      xhr.send(form);
    });
  }

  try {
    return await send(initialToken);
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 403 &&
      error.code === "CSRF_INVALID"
    ) {
      resetCsrfToken();
      return send(await ensureCsrfToken());
    }
    if (error instanceof ApiError && error.status === 401) {
      window.dispatchEvent(new CustomEvent("spacecraft:unauthorized"));
    }
    throw error;
  }
}

async function fetchModelFile(id, { signal } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/models/${encodeURIComponent(id)}/file`, {
      method: "GET",
      credentials: "include",
      headers: {
        Accept:
          "model/gltf-binary, model/gltf+json, application/octet-stream;q=0.9, application/json;q=0.8",
      },
      signal,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new ApiError("We couldn't reach the studio. Check your connection and try again.", {
      code: "NETWORK_ERROR",
    });
  }

  if (!response.ok) {
    const data = parseJsonResponse(await response.text().catch(() => ""));
    if (response.status === 401) {
      window.dispatchEvent(new CustomEvent("spacecraft:unauthorized"));
    }
    throw new ApiError(data?.message || "We couldn't load this model file just now.", {
      status: response.status,
      code: data?.code ?? null,
    });
  }

  try {
    return await response.arrayBuffer();
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new ApiError("The model download was interrupted. Please try again.", {
      code: "MODEL_DOWNLOAD_INTERRUPTED",
    });
  }
}

export const floorPlansApi = {
  list(options = {}) {
    return apiRequest("/api/floor-plans", options);
  },

  create(payload, options = {}) {
    return apiRequest("/api/floor-plans", {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  get(id, options = {}) {
    return apiRequest(`/api/floor-plans/${encodeURIComponent(id)}`, options);
  },

  update(id, payload, options = {}) {
    return apiRequest(`/api/floor-plans/${encodeURIComponent(id)}`, {
      ...options,
      method: "PATCH",
      body: payload,
    });
  },

  remove(id, options = {}) {
    return apiRequest(`/api/floor-plans/${encodeURIComponent(id)}`, {
      ...options,
      method: "DELETE",
    });
  },

  estimate(payload, options = {}) {
    return apiRequest("/api/floor-plans/estimate", {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  listCollaborators(id, options = {}) {
    return apiRequest(`/api/floor-plans/${encodeURIComponent(id)}/collaborators`, options);
  },

  invite(id, payload, options = {}) {
    return apiRequest(`/api/floor-plans/${encodeURIComponent(id)}/collaborators/invite`, {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  revokeInvitation(id, invitationId, options = {}) {
    return apiRequest(
      `/api/floor-plans/${encodeURIComponent(id)}/collaborators/invitations/${encodeURIComponent(invitationId)}`,
      {
        ...options,
        method: "DELETE",
      },
    );
  },

  changeCollaboratorRole(id, userId, role, options = {}) {
    return apiRequest(
      `/api/floor-plans/${encodeURIComponent(id)}/collaborators/${encodeURIComponent(userId)}`,
      {
        ...options,
        method: "PATCH",
        body: { role },
      },
    );
  },

  removeCollaborator(id, userId, options = {}) {
    return apiRequest(
      `/api/floor-plans/${encodeURIComponent(id)}/collaborators/${encodeURIComponent(userId)}`,
      {
        ...options,
        method: "DELETE",
      },
    );
  },

  transferOwnership(id, userId, options = {}) {
    return apiRequest(`/api/floor-plans/${encodeURIComponent(id)}/collaborators/transfer`, {
      ...options,
      method: "POST",
      body: { userId },
    });
  },

  listVersions(id, params = {}, options = {}) {
    const search = new URLSearchParams();
    if (params.q) search.set("q", params.q);
    if (params.source) search.set("source", params.source);
    if (params.page) search.set("page", String(params.page));
    if (params.limit) search.set("limit", String(params.limit));
    const query = search.toString();
    return apiRequest(
      `/api/floor-plans/${encodeURIComponent(id)}/versions${query ? `?${query}` : ""}`,
      options,
    );
  },

  createVersion(id, payload, options = {}) {
    return apiRequest(`/api/floor-plans/${encodeURIComponent(id)}/versions`, {
      ...options,
      method: "POST",
      body: payload,
    });
  },

  getVersion(id, versionId, options = {}) {
    return apiRequest(
      `/api/floor-plans/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}`,
      options,
    );
  },

  restoreVersion(id, versionId, payload, options = {}) {
    return apiRequest(
      `/api/floor-plans/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}/restore`,
      {
        ...options,
        method: "POST",
        body: payload,
      },
    );
  },

  deleteVersion(id, versionId, options = {}) {
    return apiRequest(
      `/api/floor-plans/${encodeURIComponent(id)}/versions/${encodeURIComponent(versionId)}`,
      {
        ...options,
        method: "DELETE",
      },
    );
  },
};

export const invitationsApi = {
  list(options = {}) {
    return apiRequest("/api/invitations", options);
  },

  accept(id, options = {}) {
    return apiRequest(`/api/invitations/${encodeURIComponent(id)}/accept`, {
      ...options,
      method: "POST",
    });
  },

  decline(id, options = {}) {
    return apiRequest(`/api/invitations/${encodeURIComponent(id)}/decline`, {
      ...options,
      method: "POST",
    });
  },
};

export const modelsApi = {
  list() {
    return apiRequest("/api/models");
  },

  get(id) {
    return apiRequest(`/api/models/${encodeURIComponent(id)}`);
  },

  upload(file, options = {}) {
    return uploadModelRequest(file, options);
  },

  rename(id, name) {
    return apiRequest(`/api/models/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: { name },
    });
  },

  remove(id) {
    return apiRequest(`/api/models/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },

  fetchFile(id, options = {}) {
    return fetchModelFile(id, options);
  },
};
