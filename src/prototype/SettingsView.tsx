"use client";

import { AppIcon } from "./AppIcon";

type SettingsViewProps = {
  teaEnabled: boolean;
  snacksEnabled: boolean;
  viewportReadout: boolean;
  onTeaChange: (value: boolean) => void;
  onSnacksChange: (value: boolean) => void;
  onViewportReadoutChange: (value: boolean) => void;
  onOpenNotebookLines: () => void;
  onReset: () => void;
};

export function SettingsView({
  teaEnabled,
  snacksEnabled,
  viewportReadout,
  onTeaChange,
  onSnacksChange,
  onViewportReadoutChange,
  onOpenNotebookLines,
  onReset,
}: SettingsViewProps) {
  return (
    <div className="proto-settings">
      <section className="proto-settings-section">
        <h3>Household</h3>
        <div className="proto-dish-row">
          <strong>Aneesh</strong>
          <small>You · planner</small>
        </div>
        <div className="proto-field">
          <label>Invite co-planner</label>
          <p className="proto-sheet-desc">
            Prototype only — no cloud household. Invite code stays local.
          </p>
          <div className="proto-invite">HOME12</div>
        </div>
      </section>

      <section className="proto-settings-section">
        <h3>Meal slots</h3>
        <div className="proto-toggle">
          <div className="proto-toggle-copy">
            <strong>Evening tea</strong>
            <span>Show an extra tea row on every day</span>
          </div>
          <button
            type="button"
            className={`proto-switch ${teaEnabled ? "is-on" : ""}`}
            role="switch"
            aria-checked={teaEnabled}
            onClick={() => onTeaChange(!teaEnabled)}
          >
            <i />
          </button>
        </div>
        <div className="proto-toggle">
          <div className="proto-toggle-copy">
            <strong>Snacks</strong>
            <span>Show an extra snack row on every day</span>
          </div>
          <button
            type="button"
            className={`proto-switch ${snacksEnabled ? "is-on" : ""}`}
            role="switch"
            aria-checked={snacksEnabled}
            onClick={() => onSnacksChange(!snacksEnabled)}
          >
            <i />
          </button>
        </div>
      </section>

      <section className="proto-settings-section">
        <h3>Account</h3>
        <div className="proto-dish-row">
          <strong>Prototype tester</strong>
          <small>/prototype has no sign-in and does not use Supabase.</small>
        </div>
      </section>

      <section className="proto-settings-section proto-settings-tools">
        <h3>Prototype tools</h3>
        <p className="proto-sheet-desc">
          Local helpers for phone testing. They never write to production.
        </p>
        <button type="button" className="proto-action-row" onClick={onOpenNotebookLines}>
          <AppIcon name="note" size={18} />
          Load 20 real notebook lines (Menu.md)
        </button>
        <div className="proto-toggle">
          <div className="proto-toggle-copy">
            <strong>Viewport readout</strong>
            <span>Show visualViewport vs innerHeight while typing</span>
          </div>
          <button
            type="button"
            className={`proto-switch ${viewportReadout ? "is-on" : ""}`}
            role="switch"
            aria-checked={viewportReadout}
            onClick={() => onViewportReadoutChange(!viewportReadout)}
          >
            <i />
          </button>
        </div>
        <button type="button" className="proto-action-row danger" onClick={onReset}>
          <AppIcon name="trash" size={18} />
          Reset prototype data
        </button>
      </section>
    </div>
  );
}
