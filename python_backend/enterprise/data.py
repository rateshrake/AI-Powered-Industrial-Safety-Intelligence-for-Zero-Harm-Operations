"""Enterprise Data Layer — mock databases for permits, maintenance, shifts, incidents, compliance."""
import state


def seed_enterprise_data():
    """Populate state with realistic mock enterprise data."""

    # ── Active Work Permits ──
    state.active_permits.update({
        "Permit_455": {
            "type": "Hot Work - Welding",
            "zone": "Zone 1",
            "status": "ACTIVE",
            "issued_to": "Crew Delta",
            "valid_until": "2026-07-08T18:00:00Z",
        },
        "Permit_301": {
            "type": "Confined Space Entry",
            "zone": "Zone 2",
            "status": "ACTIVE",
            "issued_to": "Crew Alpha",
            "valid_until": "2026-07-08T16:00:00Z",
        },
        "Permit_520": {
            "type": "Electrical Isolation",
            "zone": "Zone 3",
            "status": "ACTIVE",
            "issued_to": "Crew Bravo",
            "valid_until": "2026-07-08T20:00:00Z",
        },
    })

    # ── Equipment Maintenance Schedule ──
    state.maintenance_schedule.extend([
        {"equipment": "Compressor C-101", "zone": "Zone 1", "status": "OVERDUE", "last_inspection": "2026-06-01"},
        {"equipment": "Valve V-204",      "zone": "Zone 2", "status": "SCHEDULED", "last_inspection": "2026-07-01"},
        {"equipment": "Reactor R-310",    "zone": "Zone 3", "status": "OK",        "last_inspection": "2026-07-05"},
        {"equipment": "Heat Exchanger HX-02", "zone": "Zone 1", "status": "OVERDUE", "last_inspection": "2026-05-15"},
    ])

    # ── Shift Roster ──
    state.shift_roster.extend([
        {"shift": "Morning",   "start": "06:00", "end": "14:00", "crew": "Crew Alpha",   "zone": "Zone 2"},
        {"shift": "Afternoon", "start": "14:00", "end": "22:00", "crew": "Crew Delta",   "zone": "Zone 1"},
        {"shift": "Night",     "start": "22:00", "end": "06:00", "crew": "Crew Bravo",   "zone": "Zone 3"},
    ])

    # ── Historical Incident / Near-Miss Reports ──
    state.incident_history.extend([
        {
            "id": "INC-2024-041",
            "date": "2024-11-12",
            "zone": "Zone 1",
            "type": "H2S Release",
            "severity": "HIGH",
            "description": "H2S leak during hot work near Compressor C-101. One worker hospitalised.",
            "root_cause": "Corroded flange gasket + simultaneous hot work permit.",
            "regulation": "OISD-105 Clause 7.3",
        },
        {
            "id": "NM-2025-018",
            "date": "2025-03-22",
            "zone": "Zone 2",
            "type": "Confined Space O2 Depletion",
            "severity": "MEDIUM",
            "description": "O2 dropped to 18% during confined space entry. Crew evacuated.",
            "root_cause": "Inadequate ventilation check before entry.",
            "regulation": "Factory Act Section 36",
        },
        {
            "id": "INC-2025-055",
            "date": "2025-08-05",
            "zone": "Zone 3",
            "type": "Pressure Vessel Over-pressure",
            "severity": "HIGH",
            "description": "Reactor R-310 pressure exceeded design limit by 15%. Emergency vent activated.",
            "root_cause": "Blocked relief valve + operator missed alarm.",
            "regulation": "OISD-144 Clause 5.1",
        },
        {
            "id": "NM-2026-003",
            "date": "2026-01-10",
            "zone": "Zone 1",
            "type": "Electrical Arc Flash",
            "severity": "LOW",
            "description": "Minor arc flash during switchgear maintenance. No injuries.",
            "root_cause": "Isolation procedure not followed.",
            "regulation": "DGMS Circular 2019",
        },
    ])

    # ── Compliance Records ──
    state.compliance_records.extend([
        {"regulation": "OISD-105",       "last_audit": "2026-04-15", "status": "COMPLIANT",     "next_due": "2026-10-15"},
        {"regulation": "OISD-144",       "last_audit": "2026-03-01", "status": "NON-COMPLIANT", "next_due": "2026-09-01", "finding": "Relief valve testing overdue on R-310"},
        {"regulation": "Factory Act S36","last_audit": "2026-05-20", "status": "COMPLIANT",     "next_due": "2026-11-20"},
        {"regulation": "DGMS Circular",  "last_audit": "2025-12-10", "status": "OVERDUE",       "next_due": "2026-06-10", "finding": "Annual electrical safety audit not conducted"},
    ])
