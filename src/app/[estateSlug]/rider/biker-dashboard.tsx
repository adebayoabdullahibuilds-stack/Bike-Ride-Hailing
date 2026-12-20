"use client";

import { useEffect, useState } from "react";
import LogoutButton from "../../logout-button";

type RiderCoverageMode = "ASSIGNED_ZONE" | "ENTIRE_ESTATE";
type RiderStatus = "PENDING" | "ACTIVE" | "SUSPENDED";
type RiderAvailability = "FREE" | "BUSY";

type RiderState = {
  displayName: string | null;
  phone: string;
  plateNumber: string;
  status: RiderStatus;
  onDuty: boolean;
  availability: RiderAvailability;
  coverageMode: RiderCoverageMode;
  currentZoneId: string | null;
  currentZoneName: string | null;
  hasActiveRide: boolean;
};

type DashboardData = {
  estate: { name: string; slug: string };
  rider: RiderState;
  zones: { id: string; name: string }[];
};

type RiderUpdate = Pick<
  RiderState,
  | "status"
  | "onDuty"
  | "availability"
  | "coverageMode"
  | "currentZoneId"
  | "currentZoneName"
  | "hasActiveRide"
>;

type Action =
  | { action: "GO_ON_DUTY" }
  | { action: "GO_OFF_DUTY" }
  | { action: "SET_COVERAGE"; coverageMode: RiderCoverageMode }
  | { action: "SET_ZONE"; currentZoneId: string | null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseRiderUpdate(value: unknown): RiderUpdate | null {
  if (
    !isRecord(value) ||
    (value.status !== "PENDING" &&
      value.status !== "ACTIVE" &&
      value.status !== "SUSPENDED") ||
    typeof value.onDuty !== "boolean" ||
    (value.availability !== "FREE" && value.availability !== "BUSY") ||
    (value.coverageMode !== "ASSIGNED_ZONE" &&
      value.coverageMode !== "ENTIRE_ESTATE") ||
    (value.currentZoneId !== null && typeof value.currentZoneId !== "string") ||
    (value.currentZoneName !== null &&
      typeof value.currentZoneName !== "string") ||
    typeof value.hasActiveRide !== "boolean"
  ) {
    return null;
  }

  return {
    status: value.status,
    onDuty: value.onDuty,
    availability: value.availability,
    coverageMode: value.coverageMode,
    currentZoneId: value.currentZoneId,
    currentZoneName: value.currentZoneName,
    hasActiveRide: value.hasActiveRide,
  };
}

function parseDashboardData(value: unknown): DashboardData | null {
  if (!isRecord(value) || !isRecord(value.estate) || !isRecord(value.rider)) {
    return null;
  }
  const riderUpdate = parseRiderUpdate(value.rider);
  const rider = value.rider;
  if (
    !riderUpdate ||
    (rider.displayName !== null && typeof rider.displayName !== "string") ||
    typeof rider.phone !== "string" ||
    typeof rider.plateNumber !== "string" ||
    typeof value.estate.name !== "string" ||
    typeof value.estate.slug !== "string" ||
    !Array.isArray(value.zones)
  ) {
    return null;
  }

  const zones = value.zones.filter(
    (zone): zone is { id: string; name: string } =>
      isRecord(zone) && typeof zone.id === "string" && typeof zone.name === "string",
  );
  if (zones.length !== value.zones.length) {
    return null;
  }

  return {
    estate: { name: value.estate.name, slug: value.estate.slug },
    rider: {
      ...riderUpdate,
      displayName: rider.displayName,
      phone: rider.phone,
      plateNumber: rider.plateNumber,
    },
    zones,
  };
}

function getErrorMessage(value: unknown): string | null {
  return isRecord(value) && typeof value.error === "string"
    ? value.error
    : null;
}

function statusLabel(status: RiderStatus): string {
  return status === "ACTIVE"
    ? "Approved"
    : status === "SUSPENDED"
      ? "Suspended"
      : "Pending verification";
}

export default function BikerDashboard({
  estateSlug,
  estateName,
}: {
  estateSlug: string;
  estateName: string;
}) {
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function loadStatus() {
      setError("");
      try {
        const response = await fetch(
          `/api/${encodeURIComponent(estateSlug)}/rider/availability`,
          { cache: "no-store", signal: controller.signal },
        );
        const body: unknown = await response.json();
        if (!response.ok) {
          throw new Error(getErrorMessage(body) ?? "Could not load rider status.");
        }
        const data = parseDashboardData(body);
        if (!data) {
          throw new Error("The rider status response was incomplete.");
        }
        setDashboard(data);
      } catch (reason) {
        if (!controller.signal.aborted) {
          setError(
            reason instanceof Error ? reason.message : "Could not load rider status.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadStatus();
    return () => controller.abort();
  }, [estateSlug]);

  async function updateAvailability(action: Action) {
    setPendingAction(true);
    setError("");
    try {
      const response = await fetch(
        `/api/${encodeURIComponent(estateSlug)}/rider/availability`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action),
        },
      );
      const body: unknown = await response.json();
      if (!response.ok) {
        throw new Error(getErrorMessage(body) ?? "Could not update rider status.");
      }
      const update = isRecord(body) ? parseRiderUpdate(body.rider) : null;
      if (!update) {
        throw new Error("The rider status response was incomplete.");
      }
      setDashboard((current) =>
        current ? { ...current, rider: { ...current.rider, ...update } } : current,
      );
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Could not update rider status.",
      );
    } finally {
      setPendingAction(false);
    }
  }

  const rider = dashboard?.rider;
  const disabled = isLoading || pendingAction || !rider;
  const canGoOnDuty =
    rider?.status === "ACTIVE" &&
    rider.currentZoneId !== null &&
    !rider.hasActiveRide;
  const canEditCoverage = rider !== undefined && !rider.onDuty && !rider.hasActiveRide;
  const name = rider?.displayName?.trim() || "Biker";
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="biker-app">
      <header className="biker-header">
        <a className="biker-brand" href="#dashboard" aria-label="Estate Ride biker home">
          <span className="biker-brand-mark" aria-hidden="true">ER</span>
          <span>Estate Ride</span>
        </a>
        <div className="biker-header-estate">{dashboard?.estate.name ?? estateName}</div>
        <a className="biker-profile-link" href="#profile">Profile</a>
      </header>

      <main className="biker-main" id="dashboard">
        <section className="biker-welcome" aria-labelledby="biker-title">
          <div className="biker-avatar" aria-hidden="true">
            {initials || "B"}
          </div>
          <div>
            <p className="biker-eyebrow">{dashboard?.estate.name ?? estateName}</p>
            <h1 id="biker-title">Welcome, {name}</h1>
            <p>Manage your operating status and coverage for this estate.</p>
          </div>
        </section>

        {isLoading && (
          <p className="biker-message" role="status">Loading your saved rider status…</p>
        )}
        {error && (
          <p className="biker-error" role="alert">{error}</p>
        )}

        {rider && (
          <>
            <section className="biker-card" aria-labelledby="verification-title">
              <div className="biker-card-heading">
                <div>
                  <p className="biker-kicker">ACCOUNT</p>
                  <h2 id="verification-title">Verification status</h2>
                </div>
                <span className={`biker-badge biker-badge-${rider.status.toLowerCase()}`}>
                  {statusLabel(rider.status)}
                </span>
              </div>
              <p className="biker-supporting-copy">
                {rider.status === "ACTIVE"
                  ? "Your rider profile is approved to operate."
                  : rider.status === "SUSPENDED"
                    ? "Your account cannot go on duty. Contact estate management."
                    : "Your profile is awaiting approval from estate management."}
              </p>
            </section>

            <section className="biker-duty-card" aria-labelledby="duty-title">
              <div className="biker-card-heading">
                <div>
                  <p className="biker-kicker">WORK STATUS</p>
                  <h2 id="duty-title">Duty control</h2>
                </div>
                <span
                  className={`biker-duty-indicator ${rider.onDuty ? "is-on-duty" : ""}`}
                  aria-label={rider.onDuty ? "On duty" : "Off duty"}
                />
              </div>
              <p className="biker-supporting-copy">
                {rider.onDuty
                  ? "You are on duty and eligible for new assignments when free."
                  : "You are off duty and will not receive new assignments."}
              </p>
              <button
                className={`biker-duty-button ${rider.onDuty ? "is-offline" : ""}`}
                disabled={
                  disabled ||
                  (rider.onDuty
                    ? false
                    : !canGoOnDuty)
                }
                onClick={() =>
                  void updateAvailability({
                    action: rider.onDuty ? "GO_OFF_DUTY" : "GO_ON_DUTY",
                  })
                }
                type="button"
              >
                {pendingAction
                  ? "Updating…"
                  : rider.onDuty
                    ? "Go off duty"
                    : "Go on duty"}
              </button>
              {rider.status !== "ACTIVE" && (
                <p className="biker-control-note">
                  Only approved, active riders can go on duty.
                </p>
              )}
              {rider.hasActiveRide && (
                <p className="biker-control-note">
                  Going off duty stops new assignments but does not cancel your active trip.
                </p>
              )}
            </section>

            <section className="biker-card" aria-labelledby="coverage-title">
              <div className="biker-card-heading">
                <div>
                  <p className="biker-kicker">COVERAGE</p>
                  <h2 id="coverage-title">Where you can operate</h2>
                </div>
                <span className="biker-lock-state">
                  {rider.onDuty ? "Locked while on duty" : "Set while off duty"}
                </span>
              </div>
              <fieldset className="biker-coverage-options" disabled={disabled || !canEditCoverage}>
                <legend>Coverage mode</legend>
                <label className="biker-option">
                  <input
                    checked={rider.coverageMode === "ASSIGNED_ZONE"}
                    name="coverage-mode"
                    onChange={() =>
                      void updateAvailability({
                        action: "SET_COVERAGE",
                        coverageMode: "ASSIGNED_ZONE",
                      })
                    }
                    type="radio"
                  />
                  <span>
                    <strong>Assigned zone</strong>
                    <small>Receive eligible pickups in your current zone.</small>
                  </span>
                </label>
                <label className="biker-option">
                  <input
                    checked={rider.coverageMode === "ENTIRE_ESTATE"}
                    name="coverage-mode"
                    onChange={() =>
                      void updateAvailability({
                        action: "SET_COVERAGE",
                        coverageMode: "ENTIRE_ESTATE",
                      })
                    }
                    type="radio"
                  />
                  <span>
                    <strong>Entire estate</strong>
                    <small>Receive eligible pickups from any zone in this estate.</small>
                  </span>
                </label>
              </fieldset>
            </section>

            <section className="biker-card" aria-labelledby="zone-title">
              <div className="biker-card-heading">
                <div>
                  <p className="biker-kicker">OPERATING LOCATION</p>
                  <h2 id="zone-title">Current zone</h2>
                </div>
                <span className="biker-zone-icon" aria-hidden="true">⌖</span>
              </div>
              <p className="biker-current-zone">
                {rider.currentZoneName ?? "No operating zone selected"}
              </p>
              <label className="biker-zone-label" htmlFor="biker-zone-select">
                Change zone while off duty
              </label>
              <select
                disabled={disabled || !canEditCoverage}
                id="biker-zone-select"
                onChange={(event) =>
                  void updateAvailability({
                    action: "SET_ZONE",
                    currentZoneId: event.target.value || null,
                  })
                }
                value={rider.currentZoneId ?? ""}
              >
                <option value="">No zone selected</option>
                {dashboard?.zones.map((zone) => (
                  <option key={zone.id} value={zone.id}>{zone.name}</option>
                ))}
              </select>
            </section>

            <section className="biker-card" aria-labelledby="availability-title">
              <div className="biker-card-heading">
                <div>
                  <p className="biker-kicker">ASSIGNMENT STATUS</p>
                  <h2 id="availability-title">Availability</h2>
                </div>
                <span
                  className={`biker-badge ${rider.availability === "FREE" ? "biker-badge-free" : "biker-badge-busy"}`}
                >
                  {rider.availability === "FREE" ? "Free" : "Busy"}
                </span>
              </div>
              <p className="biker-supporting-copy">
                Duty and availability are separate: being on duty does not mark you free.
              </p>
            </section>

            <section className="biker-card" aria-labelledby="activity-title">
              <div className="biker-card-heading">
                <div>
                  <p className="biker-kicker">ACTIVITY</p>
                  <h2 id="activity-title">Current ride</h2>
                </div>
              </div>
              <p className="biker-supporting-copy">
                {rider.hasActiveRide
                  ? "An active trip is in progress. Trip controls are not available in this phase."
                  : "Ride activity will appear here in a future phase. Incoming requests are not available yet."}
              </p>
            </section>

            <section className="biker-card biker-profile-card" id="profile" aria-labelledby="profile-title">
              <div className="biker-card-heading">
                <div>
                  <p className="biker-kicker">YOUR PROFILE</p>
                  <h2 id="profile-title">Profile details</h2>
                </div>
              </div>
              <dl className="biker-profile-details">
                <div><dt>Name</dt><dd>{rider.displayName || "Not provided"}</dd></div>
                <div><dt>Phone</dt><dd>{rider.phone}</dd></div>
                <div><dt>Plate number</dt><dd>{rider.plateNumber}</dd></div>
              </dl>
              <LogoutButton />
            </section>
          </>
        )}
      </main>
      <footer className="biker-footer">
        <span>Estate Ride</span>
        <span>Rider operations · {dashboard?.estate.name ?? estateName}</span>
      </footer>
    </div>
  );
}
