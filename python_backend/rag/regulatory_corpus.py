"""
Illustrative Regulatory Corpus for RAG Demonstration
=====================================================
IMPORTANT DISCLAIMER: These clauses are ILLUSTRATIVE and written in our own words.
They are modeled on the STRUCTURE and TOPICS of real Indian industrial safety
standards (OISD-105, OISD-144, Factory Act 1948, DGMS Circulars) for
demonstration purposes only. They do NOT reproduce the actual proprietary
standard text verbatim. This corpus is intended solely for hackathon
demonstration of Retrieval-Augmented Generation (RAG) capabilities.
=====================================================
"""

REGULATORY_CLAUSES = [
    {
        "ref": "OISD-105 §4.2.3",
        "title": "Hot Work Permit — Atmospheric Testing Requirements",
        "text": (
            "Before any hot work permit is issued or renewed in a process area, the permit "
            "issuing authority shall ensure that atmospheric testing is conducted within the "
            "work zone. The concentration of flammable gases must be below 1% of the Lower "
            "Explosive Limit (LEL) as measured by a calibrated combustible gas detector. "
            "Hydrogen sulphide (H2S) concentration must not exceed 10 ppm at the work location. "
            "If at any point during hot work operations the H2S level rises above 10 ppm or "
            "flammable gas concentration exceeds 1% LEL, all hot work shall be immediately "
            "suspended, the permit shall be revoked, and the area shall be evacuated until "
            "atmospheric conditions return to safe limits. The permit issuing authority must "
            "be notified within 5 minutes of any such suspension. Re-issuance of the permit "
            "requires fresh atmospheric testing and sign-off by the area safety officer. "
            "Continuous gas monitoring equipment shall be deployed and remain operational "
            "throughout the duration of hot work activities."
        ),
    },
    {
        "ref": "Factory Act §36.2",
        "title": "Confined Space Entry — Pre-Entry Verification Protocol",
        "text": (
            "No worker shall enter a confined space in any factory premises unless the "
            "following conditions are satisfied: (a) the oxygen concentration has been verified "
            "to be between 19.5% and 23.5% by volume; (b) toxic gas concentrations are below "
            "the permissible exposure limit — specifically H2S below 10 ppm and CO below "
            "35 ppm; (c) a standby person is stationed at the entry point with rescue equipment; "
            "(d) continuous ventilation is provided and verified; (e) a valid confined space "
            "entry permit has been issued by the competent person. The permit shall specify the "
            "maximum duration of entry, the names of authorised entrants, the rescue plan, and "
            "the communication protocol. If at any time during the entry atmospheric conditions "
            "deteriorate beyond safe limits, all personnel must evacuate immediately and the "
            "entry permit is automatically void. Re-entry requires a complete re-assessment "
            "and fresh permit issuance."
        ),
    },
    {
        "ref": "OISD-105 §7.1.1",
        "title": "Gas Detection Thresholds and Alarm Response Procedures",
        "text": (
            "Fixed and portable gas detection systems shall be calibrated and maintained in "
            "accordance with manufacturer specifications. For hydrocarbon processing facilities, "
            "the following alarm set points are mandatory: H2S — Low alarm at 10 ppm, High "
            "alarm at 15 ppm, Emergency alarm at 25 ppm; LEL — Low alarm at 10% LEL, High "
            "alarm at 20% LEL. Upon activation of a High alarm, all non-essential personnel "
            "shall vacate the affected zone and hot work permits in the zone shall be immediately "
            "suspended. Upon activation of an Emergency alarm, full evacuation of the zone and "
            "adjacent zones must commence, emergency response teams shall be mobilised, and "
            "all operations in the affected area shall cease until the area commander declares "
            "the zone safe. Gas detection readings must be logged continuously and retained for "
            "a minimum of 12 months for regulatory audit purposes."
        ),
    },
    {
        "ref": "OISD-105 §6.3.2",
        "title": "Maintenance Lockout-Tagout (LOTO) Procedures",
        "text": (
            "Before any maintenance, servicing, or repair work is performed on equipment that "
            "could release hazardous energy, a formal Lockout-Tagout procedure shall be executed. "
            "The procedure requires: (a) identification of all energy sources — electrical, "
            "mechanical, hydraulic, pneumatic, thermal, and chemical; (b) notification of all "
            "affected personnel; (c) orderly shutdown of equipment; (d) physical isolation of "
            "each energy source using approved lockout devices; (e) application of warning tags "
            "bearing the name, date, and contact details of the authorised person; (f) "
            "verification of zero-energy state through testing. During active maintenance, the "
            "zone maintenance status shall be set to 'active_maintenance' in the plant control "
            "system. No hot work, confined space entry, or electrical switching shall be "
            "permitted in the maintenance zone unless a specific cross-permit has been issued. "
            "Removal of locks and tags shall only be performed by the original applicant or, "
            "in their absence, by the shift supervisor with documented justification."
        ),
    },
    {
        "ref": "Factory Act §42.1",
        "title": "Shift Handover and Changeover Safety Protocol",
        "text": (
            "At every shift changeover, the outgoing shift supervisor shall conduct a formal "
            "handover briefing to the incoming shift supervisor. This briefing must include: "
            "(a) status of all active work permits in the area; (b) any abnormal process "
            "conditions, alarms, or equipment defects observed during the shift; (c) status "
            "of ongoing maintenance activities and associated isolation certificates; (d) "
            "personnel count and location of all workers in the area; (e) any regulatory "
            "compliance issues or pending corrective actions. The handover shall be documented "
            "in the shift log book and signed by both supervisors. During the changeover "
            "period (typically 15-30 minutes), heightened vigilance is required as the incoming "
            "crew may lack full situational awareness. No new hazardous operations shall be "
            "initiated during the changeover window unless explicitly authorised by the plant "
            "manager. If any hazardous condition develops during changeover, the outgoing "
            "supervisor retains responsibility until the incoming supervisor formally accepts."
        ),
    },
    {
        "ref": "OISD-144 §5.1.4",
        "title": "Pressure Vessel Safety — Operating Limits and Emergency Protocols",
        "text": (
            "All pressure vessels shall be operated within the design pressure and temperature "
            "limits specified on the nameplate. Continuous monitoring of pressure and temperature "
            "is mandatory. The following alarm set points apply: Warning at 90% of Maximum "
            "Allowable Working Pressure (MAWP), Critical alarm at 95% MAWP. If pressure exceeds "
            "95% MAWP, the operator shall immediately reduce inlet flow, verify relief valve "
            "operation, and notify the shift supervisor. If pressure reaches 100% MAWP, "
            "emergency depressurisation shall be initiated and the zone shall be evacuated. "
            "Relief valves shall be tested at intervals not exceeding 12 months. Pressure "
            "vessels with overdue relief valve testing shall be de-rated to 80% of MAWP until "
            "testing is completed. Hydraulic pressure in associated piping systems shall not "
            "exceed rated pipeline pressure. Any pressure excursion event must be logged and "
            "reported to the statutory authority within 24 hours."
        ),
    },
    {
        "ref": "DGMS Circular §3.2.1",
        "title": "Electrical Isolation and Arc Flash Prevention",
        "text": (
            "Before any electrical maintenance work, the circuit shall be de-energised and "
            "isolated using approved isolation switches. An isolation certificate shall be "
            "issued by the authorised electrical engineer. The certificate must specify: "
            "(a) the exact circuits isolated; (b) the points of isolation; (c) the method of "
            "proving dead (voltage testing); (d) the expected duration of work. Earth connections "
            "shall be applied where practicable. Arc flash hazard assessment must be conducted "
            "for all electrical panels rated above 240V. Workers shall wear appropriate arc-rated "
            "PPE as determined by the incident energy calculation. Electrical isolation permits "
            "shall be cross-referenced with any active maintenance or hot work permits in the "
            "same zone to prevent conflicting operations. The isolation shall not be removed "
            "until all workers have been accounted for and the authorised person has verified "
            "that it is safe to re-energise."
        ),
    },
    {
        "ref": "OISD-105 §8.4.1",
        "title": "Emergency Evacuation — Zone-Based Response Procedures",
        "text": (
            "In the event of a confirmed emergency (gas release, fire, explosion, or structural "
            "failure), the zone-based evacuation protocol shall be activated immediately. The "
            "protocol requires: (a) activation of the zone-specific audible and visual alarm; "
            "(b) cessation of all operations in the affected zone; (c) automatic revocation of "
            "all active work permits in the zone; (d) personnel headcount at the designated "
            "assembly point within 10 minutes; (e) deployment of emergency response team. "
            "Adjacent zones shall be placed on standby alert. If the emergency involves toxic "
            "gas release (H2S > 25 ppm), adjacent zones within 100 metres shall also be "
            "evacuated. The emergency commander shall establish a command post upwind of the "
            "affected area. Re-entry to the evacuated zone is permitted only after atmospheric "
            "testing confirms safe conditions and the emergency commander issues an all-clear. "
            "All emergency events must be documented with a timeline and reported to the "
            "statutory authority within 48 hours."
        ),
    },
]
