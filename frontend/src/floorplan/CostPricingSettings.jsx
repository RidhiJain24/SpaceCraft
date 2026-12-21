import { useMemo, useState } from "react";
import { FURNITURE_BY_ID } from "../editor/furnitureCatalog";
import {
  CURRENCIES,
  DEFAULT_MATERIALS,
  MATERIAL_CATEGORIES,
  MATERIAL_CATEGORY_LABELS,
  PLAN_LIMITS,
  createCustomMaterialId,
  formatMoney,
  getDefaultUnitRate,
} from "./constants";
import {
  FP_BTN_OUTLINE,
  FP_INPUT,
  FP_LABEL,
  FP_SELECT,
  InlineNote,
  NumberField,
  SubHeading,
} from "./ui";

const DEFAULT_IDS = new Set(DEFAULT_MATERIALS.map((material) => material.id));

export default function CostPricingSettings({
  plan,
  canEdit = true,
  onCommitPlan,
  onNotice,
}) {
  const pricing = plan.pricing;
  const currency = pricing.currency;
  const materials = pricing.materials ?? [];
  const rooms = plan.rooms ?? [];
  const [matName, setMatName] = useState("");
  const [matCategory, setMatCategory] = useState("flooring");
  const [matRate, setMatRate] = useState("");
  const [matError, setMatError] = useState("");

  const updatePricing = (patch) => {
    const next = { ...pricing, ...patch };
    return onCommitPlan({ ...plan, pricing: next });
  };

  const updateNested = (field, key, value) => {
    return updatePricing({ [field]: { ...(pricing[field] ?? {}), [key]: value } });
  };

  const usage = useMemo(() => {
    const counts = new Map();
    for (const room of rooms) {
      for (const field of ["flooringMaterialId", "wallMaterialId", "ceilingMaterialId"]) {
        if (room[field]) counts.set(room[field], (counts.get(room[field]) ?? 0) + 1);
      }
    }
    return counts;
  }, [rooms]);

  const itemKeys = useMemo(() => {
    const map = new Map();
    for (const room of rooms) {
      for (const item of room.items ?? []) {
        const key = item.kind === "custom" ? `custom:${item.modelId}` : item.type;
        if (!map.has(key)) {
          map.set(key, {
            key,
            label:
              item.kind === "custom"
                ? item.label || "Custom model"
                : FURNITURE_BY_ID[item.type]?.name || item.type,
            count: 0,
          });
        }
        map.get(key).count += 1;
      }
    }
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [rooms]);

  const sortedMaterials = useMemo(() => {
    const order = new Map(MATERIAL_CATEGORIES.map((category, index) => [category, index]));
    return [...materials].sort(
      (a, b) => (order.get(a.category) ?? 9) - (order.get(b.category) ?? 9),
    );
  }, [materials]);

  const handleAddMaterial = () => {
    const name = matName.trim();
    const rate = Number(matRate);
    if (!name) {
      setMatError("Give the material a name.");
      return;
    }
    if (!Number.isFinite(rate) || rate < 0) {
      setMatError("Enter a non-negative rate per square metre.");
      return;
    }
    if (materials.length >= PLAN_LIMITS.maxMaterials) {
      setMatError(`A plan can hold at most ${PLAN_LIMITS.maxMaterials} materials.`);
      return;
    }
    let id = createCustomMaterialId();
    const existing = new Set(materials.map((material) => material.id));
    while (existing.has(id)) id = createCustomMaterialId();
    const material = { id, name: name.slice(0, 80), category: matCategory, rate: Math.round(rate * 100) / 100 };
    if (updatePricing({ materials: [...materials, material] })) {
      setMatName("");
      setMatRate("");
      setMatError("");
      onNotice?.(`${material.name} added to your materials.`);
    } else {
      setMatError("That material couldn't be added. Check the name and rate.");
    }
  };

  const handleRemoveMaterial = (material) => {
    if (DEFAULT_IDS.has(material.id)) return;
    if ((usage.get(material.id) ?? 0) > 0) {
      onNotice?.("This material is still assigned to a room. Switch that room's finish first.");
      return;
    }
    updatePricing({ materials: materials.filter((entry) => entry.id !== material.id) });
  };

  const handleUnitRate = (key, value) => {
    const current = pricing.unitRates ?? {};
    if (!Object.hasOwn(current, key) && Object.keys(current).length >= PLAN_LIMITS.maxRateKeys) {
      onNotice?.(`A plan can hold at most ${PLAN_LIMITS.maxRateKeys} custom item prices.`);
      return false;
    }
    return updateNested("unitRates", key, value);
  };

  const resetUnitRate = (key) => {
    const next = { ...(pricing.unitRates ?? {}) };
    delete next[key];
    updatePricing({ unitRates: next });
  };

  return (
    <div
      className="space-y-5"
      data-testid="cost-pricing-settings"
      data-can-edit={canEdit ? "true" : "false"}
    >
      {!canEdit && (
        <InlineNote testId="pricing-view-only-note">
          View only — currency, labour rates, opening charges and material prices can&rsquo;t be
          changed with your current access.
        </InlineNote>
      )}
      <div>
        <SubHeading>Estimate settings</SubHeading>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <label className="block" htmlFor="cost-currency">
            <span className={FP_LABEL}>Currency</span>
            <select
              id="cost-currency"
              data-testid="cost-currency"
              disabled={!canEdit}
              className={`${FP_SELECT} mt-1.5`}
              value={currency}
              onChange={(event) => updatePricing({ currency: event.target.value })}
            >
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          </label>
          <label className="block" htmlFor="cost-labor-mode">
            <span className={FP_LABEL}>Labour charging</span>
            <select
              id="cost-labor-mode"
              data-testid="cost-labor-mode"
              disabled={!canEdit}
              className={`${FP_SELECT} mt-1.5`}
              value={pricing.laborMode}
              onChange={(event) => updatePricing({ laborMode: event.target.value })}
            >
              <option value="area">Per floor area</option>
              <option value="fixed">Fixed charge</option>
            </select>
          </label>
          {pricing.laborMode === "area" ? (
            <NumberField
              id="cost-labor-rate"
              testId="cost-labor-rate"
              label={`Labour rate (${currency}/m\u00b2)`}
              value={pricing.laborRatePerSqm}
              min={0}
              disabled={!canEdit}
              onCommit={(value) => updatePricing({ laborRatePerSqm: value })}
            />
          ) : (
            <NumberField
              id="cost-labor-fixed"
              testId="cost-labor-fixed"
              label={`Fixed labour (${currency})`}
              value={pricing.laborFixed}
              min={0}
              disabled={!canEdit}
              onCommit={(value) => updatePricing({ laborFixed: value })}
            />
          )}
          <NumberField
            id="cost-electrical-rate"
            testId="cost-electrical-rate"
            label={`Electrical (${currency}/m\u00b2)`}
            value={pricing.electricalRatePerSqm}
            min={0}
            disabled={!canEdit}
            onCommit={(value) => updatePricing({ electricalRatePerSqm: value })}
          />
          <NumberField
            id="cost-misc-percent"
            testId="cost-misc-percent"
            label="Miscellaneous allowance"
            value={pricing.miscPercent}
            min={0}
            max={100}
            suffix="%"
            disabled={!canEdit}
            onCommit={(value) => updatePricing({ miscPercent: value })}
          />
        </div>
        <p className="mt-3 text-[0.76rem] leading-relaxed text-taupe">
          Labour is spread across rooms by floor area. The miscellaneous allowance is applied to each
          room subtotal. Wall paint area uses perimeter &times; 2.7 m and doesn&apos;t deduct openings.
        </p>
        <p
          className="mt-2 text-[0.74rem] leading-relaxed text-taupe"
          data-testid="cost-currency-note"
        >
          Currency changes the display symbol only. It doesn&apos;t convert the numbers you have
          entered, so re-enter rates if you switch to a different currency.
        </p>
      </div>

      <div>
        <SubHeading>Opening charges</SubHeading>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {(
            [
              ["door", "Interior door"],
              ["passage", "Passage / archway"],
              ["entrance", "Main entrance"],
              ["window", "Window"],
            ]
          ).map(([type, label]) => (
            <NumberField
              key={type}
              id={`cost-connection-${type}`}
              testId={`cost-connection-${type}`}
              label={`${label} (${currency})`}
              value={pricing.connectionRates?.[type] ?? 0}
              min={0}
              disabled={!canEdit}
              onCommit={(value) => updateNested("connectionRates", type, value)}
            />
          ))}
        </div>
        <p className="mt-2 text-[0.74rem] leading-relaxed text-taupe">
          Interior doors split their charge between the two connected rooms; entrances and windows
          belong to the room whose wall they sit on.
        </p>
      </div>

      <div>
        <SubHeading>Item prices</SubHeading>
        {itemKeys.length === 0 ? (
          <p className="mt-2 text-[0.76rem] leading-relaxed text-taupe">
            Place furniture or custom models in a room to override their unit prices here. Every item
            currently uses its {currency} default or zero.
          </p>
        ) : (
          <ul className="mt-3 space-y-2" data-testid="unit-rate-list">
            {itemKeys.map((entry) => {
              const overridden = Object.hasOwn(pricing.unitRates ?? {}, entry.key);
              return (
                <li
                  key={entry.key}
                  className="rounded-xl border border-charcoal/8 bg-linen/55 p-3"
                  data-testid={`unit-rate-row-${entry.key}`}
                >
                  <div className="flex items-end gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-sans text-[0.8rem] font-semibold text-charcoal">
                        {entry.label}
                        <span className="ml-1.5 font-normal text-taupe">&times; {entry.count}</span>
                      </p>
                      <p
                        className="mt-0.5 truncate font-sans text-[0.7rem] font-medium text-taupe"
                        data-testid={`unit-rate-status-${entry.key}`}
                        title={
                          overridden
                            ? "Using the price you entered"
                            : entry.key.startsWith("custom:")
                              ? "Not priced yet - enter your amount to include it in the estimate"
                              : "Using the illustrative default rate"
                        }
                      >
                        {overridden
                          ? "Custom price"
                          : entry.key.startsWith("custom:")
                            ? "Not priced yet"
                            : "Illustrative default"}
                      </p>
                    </div>
                    <NumberField
                      id={`unit-rate-${entry.key}`}
                      testId={`unit-rate-${entry.key}`}
                      ariaLabel={`${entry.label} unit price`}
                      value={
                        overridden ? pricing.unitRates[entry.key] : getDefaultUnitRate(entry.key)
                      }
                      min={0}
                      suffix={currency}
                      className="w-32 shrink-0"
                      disabled={!canEdit}
                      onCommit={(value) => handleUnitRate(entry.key, value)}
                    />
                    {canEdit && overridden && (
                      <button
                        type="button"
                        onClick={() => resetUnitRate(entry.key)}
                        className="pb-2 font-sans text-[0.72rem] font-semibold text-terracotta underline-offset-2 hover:underline"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div>
        <SubHeading>Material rates</SubHeading>
        <p className="mt-2 text-[0.74rem] leading-relaxed text-taupe">
          Rates are per square metre in {currency}. Flooring and ceiling apply to floor area; wall
          finishes apply to wall area.
        </p>
        <ul className="mt-3 space-y-2" data-testid="material-rate-list">
          {sortedMaterials.map((material) => {
            const used = usage.get(material.id) ?? 0;
            const removable = !DEFAULT_IDS.has(material.id) && used === 0;
            return (
              <li
                key={material.id}
                className="flex items-end gap-2 rounded-xl border border-charcoal/8 bg-linen/55 p-3"
                data-testid={`material-row-${material.id}`}
              >
                <div className="min-w-0 flex-1 pb-2">
                  <p className="truncate font-sans text-[0.8rem] font-semibold text-charcoal">
                    {material.name}
                  </p>
                  <p className="mt-0.5 font-sans text-[0.7rem] font-medium text-taupe">
                    {MATERIAL_CATEGORY_LABELS[material.category] ?? material.category}
                    {used > 0 ? ` \u00b7 used in ${used}` : ""}
                  </p>
                </div>
                <NumberField
                  id={`material-rate-${material.id}`}
                  testId={`material-rate-${material.id}`}
                  ariaLabel={`${material.name} rate per square metre`}
                  value={material.rate}
                  min={0}
                  suffix={`${currency}/m\u00b2`}
                  className="w-36 shrink-0"
                  disabled={!canEdit}
                  onCommit={(value) =>
                    updatePricing({
                      materials: materials.map((entry) =>
                        entry.id === material.id ? { ...entry, rate: value } : entry,
                      ),
                    })
                  }
                />
                {canEdit && removable ? (
                  <button
                    type="button"
                    aria-label={`Remove ${material.name}`}
                    data-testid={`remove-material-${material.id}`}
                    onClick={() => handleRemoveMaterial(material)}
                    className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg border border-charcoal/10 text-taupe transition-colors hover:border-terracotta hover:bg-terracotta hover:text-ivory"
                  >
                    &times;
                  </button>
                ) : (
                  <span className="h-9 w-8 shrink-0" aria-hidden="true" />
                )}
              </li>
            );
          })}
        </ul>
      </div>

      {canEdit && (
        <div className="rounded-2xl border border-charcoal/10 bg-linen/70 p-4">
          <SubHeading>Add a custom material</SubHeading>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="block sm:col-span-2" htmlFor="new-material-name">
              <span className={FP_LABEL}>Material name</span>
              <input
                id="new-material-name"
                data-testid="new-material-name"
                type="text"
                value={matName}
                maxLength={80}
                placeholder="e.g. Honed Kota Stone"
                onChange={(event) => {
                  setMatName(event.target.value);
                  if (matError) setMatError("");
                }}
                className={`${FP_INPUT} mt-1.5`}
              />
            </label>
            <label className="block" htmlFor="new-material-category">
              <span className={FP_LABEL}>Applies to</span>
              <select
                id="new-material-category"
                data-testid="new-material-category"
                value={matCategory}
                onChange={(event) => setMatCategory(event.target.value)}
                className={`${FP_SELECT} mt-1.5`}
              >
                {MATERIAL_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {MATERIAL_CATEGORY_LABELS[category]}
                  </option>
                ))}
              </select>
            </label>
            <label className="block" htmlFor="new-material-rate">
              <span className={FP_LABEL}>Rate ({currency}/m&sup2;)</span>
              <input
                id="new-material-rate"
                data-testid="new-material-rate"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={matRate}
                placeholder="0"
                onChange={(event) => {
                  setMatRate(event.target.value);
                  if (matError) setMatError("");
                }}
                className={`${FP_INPUT} editor-number mt-1.5`}
              />
            </label>
          </div>
          {matError && (
            <p role="alert" className="mt-2 text-xs text-terracotta">
              {matError}
            </p>
          )}
          <button
            type="button"
            data-testid="add-custom-material"
            onClick={handleAddMaterial}
            className={`${FP_BTN_OUTLINE} mt-3`}
          >
            + Add material
          </button>
          <p className="mt-2 text-[0.72rem] leading-relaxed text-taupe">
            New materials appear in every room&apos;s finish picker. Current sample rate:{" "}
            {formatMoney(Number(matRate) || 0, currency)}/m&sup2;.
          </p>
        </div>
      )}

      <InlineNote>
        Default rates and sample material prices are illustrative planning figures only, not vendor
        quotations.{" "}
        {canEdit
          ? "Edit any value above to use your own costs; the estimate recalculates automatically."
          : "Only the floor plan owner or an Editor can change these rates."}
      </InlineNote>
    </div>
  );
}
