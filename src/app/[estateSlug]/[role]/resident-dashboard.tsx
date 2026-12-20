"use client";

import { useState } from "react";
import LogoutButton from "../../logout-button";
import {
  formatFare,
  getFareForJourney,
  type JourneyDirection,
  type ResidentDashboardData,
} from "@/lib/resident/journeys";

function getInitials(displayName: string | null): string {
  if (!displayName?.trim()) {
    return "R";
  }
  return displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function JourneyDirectionCard({
  direction,
  selectedDirection,
  onSelect,
  title,
  description,
}: {
  direction: JourneyDirection;
  selectedDirection: JourneyDirection;
  onSelect: (direction: JourneyDirection) => void;
  title: string;
  description: string;
}) {
  return (
    <label className="journey-choice">
      <input
        checked={selectedDirection === direction}
        name="journey-direction"
        onChange={() => onSelect(direction)}
        type="radio"
        value={direction}
      />
      <span className="journey-choice-copy">
        <span className="journey-choice-title">{title}</span>
        <span className="journey-choice-description">{description}</span>
      </span>
    </label>
  );
}

export default function ResidentDashboard({
  data,
}: {
  data: ResidentDashboardData;
}) {
  const [direction, setDirection] = useState<JourneyDirection>("HOME_TO_GATE");
  const [selectedZoneId, setSelectedZoneId] = useState(
    data.status === "ready" ? data.eligibleZones[0]?.id ?? "" : "",
  );
  const firstName = data.displayName?.trim().split(/\s+/)[0] || "there";

  const selectedZone =
    data.status === "ready"
      ? data.eligibleZones.find((zone) => zone.id === selectedZoneId)
      : undefined;
  const fare =
    data.status === "ready" && selectedZone
      ? getFareForJourney(direction, data.homeZone.id, selectedZone.id, data.fares)
      : null;

  return (
    <div className="resident-app">
      <header className="resident-header">
        <a className="brand" href="#home" aria-label="Estate Ride home">
          <span className="brand-mark" aria-hidden="true">ER</span>
          <span>Estate Ride</span>
        </a>
        <nav className="resident-nav" aria-label="Resident navigation">
          <a href="#location">My home</a>
          <a href="#journey">Plan a journey</a>
          <a href="#support">Support</a>
        </nav>
        <div className="resident-account">
          <span className="resident-avatar" aria-hidden="true">
            {getInitials(data.displayName)}
          </span>
          <span className="resident-account-name">
            {data.displayName || "Resident"}
          </span>
          <LogoutButton />
        </div>
      </header>

      <main className="resident-main" id="home">
        <section className="resident-welcome" aria-labelledby="welcome-title">
          <p className="resident-eyebrow">{data.estateName}</p>
          <h1 id="welcome-title">Good day, {firstName}.</h1>
          <p>
            Getting around your estate starts here. Choose a journey to check
            the configured fare.
          </p>
        </section>

        {data.status === "profile-unavailable" ? (
          <section className="resident-notice" aria-labelledby="profile-error-title">
            <h2 id="profile-error-title">Home location unavailable</h2>
            <p>
              We couldn&apos;t load a registered home location for this estate.
              Please contact your estate management team for help.
            </p>
          </section>
        ) : (
          <>
            <section
              className="home-location-card"
              id="location"
              aria-labelledby="location-title"
            >
              <div className="location-symbol" aria-hidden="true">⌂</div>
              <div>
                <p className="card-kicker">YOUR REGISTERED HOME</p>
                <p className="house-number-label">House number</p>
                <h2 id="location-title">{data.houseNumber}</h2>
                <p>{data.homeZone.name}</p>
                <p className="location-estate">{data.estateName}</p>
              </div>
            </section>

            <section
              className="journey-card"
              id="journey"
              aria-labelledby="journey-title"
            >
              <div className="section-heading">
                <div>
                  <p className="card-kicker">PLAN A RIDE</p>
                  <h2 id="journey-title">Where are you heading?</h2>
                </div>
                <span className="journey-step" aria-hidden="true">01</span>
              </div>

              {data.eligibleZones.length === 0 ? (
                <div className="empty-zones" role="status">
                  <h3>No gates or main roads listed yet</h3>
                  <p>
                    Journey options will appear when eligible zones are
                    registered for {data.estateName}.
                  </p>
                </div>
              ) : (
                <>
                  <fieldset className="journey-directions">
                    <legend>Choose your journey</legend>
                    <JourneyDirectionCard
                      direction="HOME_TO_GATE"
                      selectedDirection={direction}
                      onSelect={setDirection}
                      title="Home to gate"
                      description="Start at your registered home"
                    />
                    <JourneyDirectionCard
                      direction="GATE_TO_HOME"
                      selectedDirection={direction}
                      onSelect={setDirection}
                      title="Gate to home"
                      description="Head back to your registered home"
                    />
                  </fieldset>

                  <div className="journey-route">
                    {direction === "HOME_TO_GATE" ? (
                      <>
                        <div className="route-point">
                          <span className="route-marker route-marker-home" aria-hidden="true" />
                          <div>
                            <span className="route-label">Pickup</span>
                            <p>{data.houseNumber}, {data.homeZone.name}</p>
                          </div>
                        </div>
                        <div className="route-point">
                          <span className="route-marker route-marker-destination" aria-hidden="true" />
                          <div>
                            <label htmlFor="journey-zone">Destination</label>
                            <select
                              id="journey-zone"
                              onChange={(event) => setSelectedZoneId(event.target.value)}
                              value={selectedZoneId}
                            >
                              {data.eligibleZones.map((zone) => (
                                <option key={zone.id} value={zone.id}>
                                  {zone.name} · {zone.type === "GATE" ? "Gate" : "Main road"}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="route-point">
                          <span className="route-marker route-marker-gate" aria-hidden="true" />
                          <div>
                            <label htmlFor="journey-zone">Pickup zone</label>
                            <select
                              id="journey-zone"
                              onChange={(event) => setSelectedZoneId(event.target.value)}
                              value={selectedZoneId}
                            >
                              {data.eligibleZones.map((zone) => (
                                <option key={zone.id} value={zone.id}>
                                  {zone.name} · {zone.type === "GATE" ? "Gate" : "Main road"}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <div className="route-point">
                          <span className="route-marker route-marker-home" aria-hidden="true" />
                          <div>
                            <span className="route-label">Destination</span>
                            <p>{data.houseNumber}, {data.homeZone.name}</p>
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="fare-preview" aria-live="polite">
                    <div>
                      <p className="card-kicker">CONFIGURED FARE</p>
                      <p className="fare-caption">
                        {selectedZone
                          ? `${direction === "HOME_TO_GATE" ? data.homeZone.name : selectedZone.name} to ${direction === "HOME_TO_GATE" ? selectedZone.name : data.homeZone.name}`
                          : "Select a destination to preview"}
                      </p>
                    </div>
                    <p className="fare-amount">
                      {fare
                        ? formatFare(fare.amountMinor, fare.currency)
                        : "Fare unavailable"}
                    </p>
                  </div>
                  {!fare && (
                    <p className="fare-unavailable" role="status">
                      No active fare is configured for this journey. Please
                      contact estate management for assistance.
                    </p>
                  )}
                </>
              )}
              <button className="booking-button" disabled type="button">
                Booking not available yet
              </button>
              <p className="booking-note">
                You can preview configured fares here. Ride requests will be
                available in a future update.
              </p>
            </section>
          </>
        )}

        <aside className="support-card" id="support" aria-labelledby="support-title">
          <div className="support-icon" aria-hidden="true">i</div>
          <div>
            <h2 id="support-title">Estate-specific rides</h2>
            <p>
              Ride options and fares are set by {data.estateName}. For help
              with your home details or available routes, contact your estate
              management team.
            </p>
          </div>
        </aside>
      </main>
      <footer className="resident-footer">
        <span>Estate Ride</span>
        <span>For registered residents of {data.estateName}</span>
      </footer>
    </div>
  );
}
