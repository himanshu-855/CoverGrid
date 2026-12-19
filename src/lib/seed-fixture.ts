import type {
  AssignmentRole,
  CalendarType,
  DayOverride,
  EngineAssignment,
  EngineData,
  EngineEmployee,
  EngineLeave,
  EngineProcess,
  ProcessType,
} from "./engine";

export const PODS = [
  { key: "alpha", name: "Alpha Pod", leadEmail: "aarav.sharma@covergrid.in" },
  { key: "beacon", name: "Beacon Pod", leadEmail: "ananya.gupta@covergrid.in" },
  { key: "crest", name: "Crest Pod", leadEmail: "neha.kulkarni@covergrid.in" },
  { key: "delta", name: "Delta Pod", leadEmail: "rahul.chatterjee@covergrid.in" },
  { key: "echo", name: "Echo Pod", leadEmail: "manish.tiwari@covergrid.in" },
  { key: "flux", name: "Flux Pod", leadEmail: "suresh.shetty@covergrid.in" },
] as const;

export type PodKey = (typeof PODS)[number]["key"];

export interface EmployeeSeed {
  name: string;
  email: string;
  podKey: PodKey;
  isPodLead: boolean;
  preferredOffDays: number[];
  maxConsecutiveWorkDays: number;
}

export const EMPLOYEES: EmployeeSeed[] = [
  // Alpha Pod (5)
  { name: "Aarav Sharma", email: "aarav.sharma@covergrid.in", podKey: "alpha", isPodLead: true, preferredOffDays: [0], maxConsecutiveWorkDays: 6 },
  { name: "Priya Nair", email: "priya.nair@covergrid.in", podKey: "alpha", isPodLead: false, preferredOffDays: [6], maxConsecutiveWorkDays: 6 },
  { name: "Rohan Verma", email: "rohan.verma@covergrid.in", podKey: "alpha", isPodLead: false, preferredOffDays: [0, 6], maxConsecutiveWorkDays: 5 },
  { name: "Sneha Iyer", email: "sneha.iyer@covergrid.in", podKey: "alpha", isPodLead: false, preferredOffDays: [3], maxConsecutiveWorkDays: 6 },
  { name: "Kabir Mehta", email: "kabir.mehta@covergrid.in", podKey: "alpha", isPodLead: false, preferredOffDays: [0], maxConsecutiveWorkDays: 6 },

  // Beacon Pod (6)
  { name: "Ananya Gupta", email: "ananya.gupta@covergrid.in", podKey: "beacon", isPodLead: true, preferredOffDays: [0], maxConsecutiveWorkDays: 6 },
  { name: "Vikram Joshi", email: "vikram.joshi@covergrid.in", podKey: "beacon", isPodLead: false, preferredOffDays: [0], maxConsecutiveWorkDays: 6 },
  { name: "Meera Krishnan", email: "meera.krishnan@covergrid.in", podKey: "beacon", isPodLead: false, preferredOffDays: [6], maxConsecutiveWorkDays: 6 },
  { name: "Arjun Reddy", email: "arjun.reddy@covergrid.in", podKey: "beacon", isPodLead: false, preferredOffDays: [], maxConsecutiveWorkDays: 6 },
  { name: "Kavya Menon", email: "kavya.menon@covergrid.in", podKey: "beacon", isPodLead: false, preferredOffDays: [0, 6], maxConsecutiveWorkDays: 5 },
  { name: "Siddharth Rao", email: "siddharth.rao@covergrid.in", podKey: "beacon", isPodLead: false, preferredOffDays: [3], maxConsecutiveWorkDays: 6 },

  // Crest Pod (5)
  { name: "Neha Kulkarni", email: "neha.kulkarni@covergrid.in", podKey: "crest", isPodLead: true, preferredOffDays: [0], maxConsecutiveWorkDays: 6 },
  { name: "Aditya Deshmukh", email: "aditya.deshmukh@covergrid.in", podKey: "crest", isPodLead: false, preferredOffDays: [0], maxConsecutiveWorkDays: 6 },
  { name: "Pooja Bansal", email: "pooja.bansal@covergrid.in", podKey: "crest", isPodLead: false, preferredOffDays: [6], maxConsecutiveWorkDays: 6 },
  { name: "Karan Malhotra", email: "karan.malhotra@covergrid.in", podKey: "crest", isPodLead: false, preferredOffDays: [], maxConsecutiveWorkDays: 6 },
  { name: "Divya Pillai", email: "divya.pillai@covergrid.in", podKey: "crest", isPodLead: false, preferredOffDays: [0], maxConsecutiveWorkDays: 5 },

  // Delta Pod (6)
  { name: "Rahul Chatterjee", email: "rahul.chatterjee@covergrid.in", podKey: "delta", isPodLead: true, preferredOffDays: [0], maxConsecutiveWorkDays: 6 },
  { name: "Ishita Sen", email: "ishita.sen@covergrid.in", podKey: "delta", isPodLead: false, preferredOffDays: [6], maxConsecutiveWorkDays: 6 },
  { name: "Nikhil Agarwal", email: "nikhil.agarwal@covergrid.in", podKey: "delta", isPodLead: false, preferredOffDays: [0], maxConsecutiveWorkDays: 6 },
  { name: "Tanvi Kapoor", email: "tanvi.kapoor@covergrid.in", podKey: "delta", isPodLead: false, preferredOffDays: [0, 6], maxConsecutiveWorkDays: 5 },
  { name: "Varun Bhatia", email: "varun.bhatia@covergrid.in", podKey: "delta", isPodLead: false, preferredOffDays: [3], maxConsecutiveWorkDays: 6 },
  { name: "Shreya Bose", email: "shreya.bose@covergrid.in", podKey: "delta", isPodLead: false, preferredOffDays: [], maxConsecutiveWorkDays: 6 },

  // Echo Pod (4)
  { name: "Manish Tiwari", email: "manish.tiwari@covergrid.in", podKey: "echo", isPodLead: true, preferredOffDays: [0], maxConsecutiveWorkDays: 6 },
  { name: "Ritu Saxena", email: "ritu.saxena@covergrid.in", podKey: "echo", isPodLead: false, preferredOffDays: [6], maxConsecutiveWorkDays: 6 },
  { name: "Deepak Choudhary", email: "deepak.choudhary@covergrid.in", podKey: "echo", isPodLead: false, preferredOffDays: [0], maxConsecutiveWorkDays: 6 },
  { name: "Nandini Hegde", email: "nandini.hegde@covergrid.in", podKey: "echo", isPodLead: false, preferredOffDays: [3], maxConsecutiveWorkDays: 6 },

  // Flux Pod (6)
  { name: "Suresh Shetty", email: "suresh.shetty@covergrid.in", podKey: "flux", isPodLead: true, preferredOffDays: [0], maxConsecutiveWorkDays: 6 },
  { name: "Aishwarya Pawar", email: "aishwarya.pawar@covergrid.in", podKey: "flux", isPodLead: false, preferredOffDays: [6], maxConsecutiveWorkDays: 6 },
  { name: "Gaurav Mishra", email: "gaurav.mishra@covergrid.in", podKey: "flux", isPodLead: false, preferredOffDays: [0], maxConsecutiveWorkDays: 6 },
  { name: "Swati Deshpande", email: "swati.deshpande@covergrid.in", podKey: "flux", isPodLead: false, preferredOffDays: [0, 6], maxConsecutiveWorkDays: 5 },
  { name: "Pranav Kulkarni", email: "pranav.kulkarni@covergrid.in", podKey: "flux", isPodLead: false, preferredOffDays: [], maxConsecutiveWorkDays: 6 },
  { name: "Zoya Khan", email: "zoya.khan@covergrid.in", podKey: "flux", isPodLead: false, preferredOffDays: [0], maxConsecutiveWorkDays: 6 },
];

export interface ProcessSeed {
  type: ProcessType;
  name?: string;
  calendarType: CalendarType;
  minCoverage: number;
  dayOverrides: DayOverride[];
  assignments: Array<{ email: string; role: AssignmentRole }>;
}

export interface BrandSeed {
  name: string;
  podKey: PodKey;
  processes: ProcessSeed[];
}

export const BRANDS: BrandSeed[] = [
  // --- Single-resource brands (19 total) ---
  // 1. CONFLICT SCENARIO (a): Single-employee ALL_365 brand with no backup (GlowVeda CS)
  // Also demonstrates mixed calendars on one brand (CS = ALL_365, ACC = EXCEPT_SUN_AND_HOLIDAYS).
  {
    name: "GlowVeda",
    podKey: "alpha",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "aarav.sharma@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "ACC",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "aarav.sharma@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "KhaadiCraft",
    podKey: "alpha",
    processes: [
      {
        type: "CS",
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "priya.nair@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "NDR",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "priya.nair@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "NutriCrunch",
    podKey: "alpha",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "rohan.verma@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "RETENTION",
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "rohan.verma@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "PawPure",
    podKey: "beacon",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "ananya.gupta@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "NDR",
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "ananya.gupta@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "VedaHerbals",
    podKey: "beacon",
    processes: [
      {
        type: "CS",
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "vikram.joshi@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "ACC",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "vikram.joshi@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "BreezeWear",
    podKey: "beacon",
    processes: [
      {
        type: "CS",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "meera.krishnan@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "SpiceBox",
    podKey: "beacon",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "arjun.reddy@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "NDR",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "arjun.reddy@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "AuraSkin",
    podKey: "crest",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "neha.kulkarni@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "RETENTION",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "neha.kulkarni@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "MunchMate",
    podKey: "crest",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "aditya.deshmukh@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "TailWag",
    podKey: "crest",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "pooja.bansal@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "NDR",
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "pooja.bansal@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "Loomora",
    podKey: "delta",
    processes: [
      {
        type: "CS",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "rahul.chatterjee@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "ACC",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "rahul.chatterjee@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "ZestBite",
    podKey: "delta",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "ishita.sen@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  // Ishita Sen owns 2 brands (ZestBite & SilkRoot)
  {
    name: "SilkRoot",
    podKey: "delta",
    processes: [
      {
        type: "CS",
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "ishita.sen@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "RETENTION",
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "ishita.sen@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  // dayOverrides example #1: specific sale date (2026-12-26) requires minCoverage 2
  {
    name: "RoastCraft",
    podKey: "echo",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [{ date: "2026-12-26", minCoverage: 2 }],
        assignments: [{ email: "manish.tiwari@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "Pawsome",
    podKey: "echo",
    processes: [
      {
        type: "CS",
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "ritu.saxena@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  // Ritu Saxena owns 2 brands (Pawsome & ThreadLine)
  {
    name: "ThreadLine",
    podKey: "echo",
    processes: [
      {
        type: "CS",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "ritu.saxena@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "NDR",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "ritu.saxena@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "DewDrop",
    podKey: "flux",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "suresh.shetty@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "ACC",
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "suresh.shetty@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  {
    name: "CrunchCo",
    podKey: "flux",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "aishwarya.pawar@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  // Aishwarya Pawar owns 2 brands (CrunchCo & FurHaven)
  {
    name: "FurHaven",
    podKey: "flux",
    processes: [
      {
        type: "CS",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "aishwarya.pawar@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "NDR",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "aishwarya.pawar@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },

  // --- Multi-employee brands (5 total) ---
  // 20. Split by process (CS / ACC / NDR, one person each)
  {
    name: "UrbanThread",
    podKey: "alpha",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "sneha.iyer@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "ACC",
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "kabir.mehta@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "NDR",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "priya.nair@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  // 21. Split by process (CS / ACC / NDR, one person each)
  {
    name: "PurePetal",
    podKey: "crest",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "karan.malhotra@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "ACC",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "divya.pillai@covergrid.in", role: "PRIMARY" }],
      },
      {
        type: "NDR",
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "aditya.deshmukh@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  // 22. CONFLICT SCENARIO (c): minCoverage 2 shared process with leave clash
  // Also dayOverrides example #2: Mondays (weekday 1) explicitly reinforced at minCoverage 2
  {
    name: "KetoKraft",
    podKey: "delta",
    processes: [
      {
        type: "CS",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 2,
        dayOverrides: [{ weekday: 1, minCoverage: 2 }],
        assignments: [
          { email: "nikhil.agarwal@covergrid.in", role: "PRIMARY" },
          { email: "tanvi.kapoor@covergrid.in", role: "PRIMARY" },
        ],
      },
    ],
  },
  // 23. CONFLICT SCENARIO (b): 3-employee brand where one is BACKUP on CS;
  // Deepak Choudhary has leave on 2027-01-19 (Tue, open day), Nandini Hegde (BACKUP) is available with 0 slack.
  {
    name: "VelvetPaws",
    podKey: "echo",
    processes: [
      {
        type: "CS",
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [
          { email: "deepak.choudhary@covergrid.in", role: "PRIMARY" },
          { email: "nandini.hegde@covergrid.in", role: "BACKUP" },
        ],
      },
      {
        type: "RETENTION",
        calendarType: "EXCEPT_SUN_AND_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "manish.tiwari@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
  // 24. Overlapping assignments (Gaurav Mishra on CS & RETENTION; Swati Deshpande shares CS)
  {
    name: "ZenHydrate",
    podKey: "flux",
    processes: [
      {
        type: "CS",
        calendarType: "ALL_365",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [
          { email: "gaurav.mishra@covergrid.in", role: "PRIMARY" },
          { email: "swati.deshpande@covergrid.in", role: "PRIMARY" },
        ],
      },
      {
        type: "RETENTION",
        calendarType: "EXCEPT_HOLIDAYS",
        minCoverage: 1,
        dayOverrides: [],
        assignments: [{ email: "gaurav.mishra@covergrid.in", role: "PRIMARY" }],
      },
    ],
  },
];

// Illustrative Indian public holidays for Dec 2026 & Jan 2027 (editable in UI)
export const HOLIDAYS = [
  { date: "2026-12-25", name: "Christmas Day" },
  { date: "2027-01-01", name: "New Year's Day" },
  { date: "2027-01-14", name: "Makar Sankranti / Pongal" },
  { date: "2027-01-26", name: "Republic Day" },
];

export interface LeaveSeed {
  email: string;
  date: string;
  type: "PLANNED" | "COMP_OFF";
  status: "PENDING" | "APPROVED" | "REJECTED";
  note: string;
}

// 7 PLANNED leaves + 1 COMP_OFF leave in Dec 2026 & Jan 2027
export const LEAVES: LeaveSeed[] = [
  // CONFLICT SCENARIO (c): KetoKraft CS requires 2; Tanvi Kapoor is on leave on Mon 2026-12-21
  {
    email: "tanvi.kapoor@covergrid.in",
    date: "2026-12-21",
    type: "PLANNED",
    status: "APPROVED",
    note: "Family wedding (Scenario c: minCoverage 2 clash)",
  },
  // CONFLICT SCENARIO (a): GlowVeda CS (ALL_365) has only Aarav Sharma; leave on Mon 2026-12-28 leaves 0 coverage
  {
    email: "aarav.sharma@covergrid.in",
    date: "2026-12-28",
    type: "PLANNED",
    status: "APPROVED",
    note: "Year-end break (Scenario a: single-employee ALL_365 gap)",
  },
  {
    email: "priya.nair@covergrid.in",
    date: "2026-12-29",
    type: "PLANNED",
    status: "APPROVED",
    note: "Personal leave",
  },
  {
    email: "vikram.joshi@covergrid.in",
    date: "2027-01-04",
    type: "PLANNED",
    status: "APPROVED",
    note: "Outstation travel",
  },
  {
    email: "karan.malhotra@covergrid.in",
    date: "2027-01-08",
    type: "COMP_OFF",
    status: "APPROVED",
    note: "Comp-off for Christmas Day coverage",
  },
  {
    email: "neha.kulkarni@covergrid.in",
    date: "2027-01-15",
    type: "PLANNED",
    status: "APPROVED",
    note: "Post-Sankranti family visit",
  },
  // CONFLICT SCENARIO (b): VelvetPaws CS primary Deepak Choudhary on leave Tue 2027-01-19;
  // Backup Nandini Hegde (preferredOffDays: [3] Wed) is available that Tuesday with 0 slack.
  {
    email: "deepak.choudhary@covergrid.in",
    date: "2027-01-19",
    type: "PLANNED",
    status: "APPROVED",
    note: "Medical appointment (Scenario b: backup required)",
  },
  {
    email: "varun.bhatia@covergrid.in",
    date: "2027-01-22",
    type: "PLANNED",
    status: "APPROVED",
    note: "Personal errand",
  },
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Materializes the deterministic seed fixture into in-memory EngineData with
 * zero-padded insertion-ordered IDs, without touching the database.
 */
export function buildSeededEngineData(): {
  data: EngineData;
  brandNameById: Map<string, string>;
  processById: Map<string, EngineProcess>;
} {
  const podIdByKey = new Map<PodKey, string>();
  PODS.forEach((pod, idx) => {
    podIdByKey.set(pod.key, `pod-${pad2(idx + 1)}`);
  });

  const empIdByEmail = new Map<string, string>();
  const employees: EngineEmployee[] = EMPLOYEES.map((emp, idx) => {
    const id = `emp-${pad2(idx + 1)}`;
    empIdByEmail.set(emp.email, id);
    return {
      id,
      name: emp.name,
      podId: podIdByKey.get(emp.podKey)!,
      isPodLead: emp.isPodLead,
      preferredOffDays: [...emp.preferredOffDays],
      maxConsecutiveWorkDays: emp.maxConsecutiveWorkDays,
      active: true,
    };
  });

  const brandNameById = new Map<string, string>();
  const processById = new Map<string, EngineProcess>();
  const processes: EngineProcess[] = [];
  const assignments: EngineAssignment[] = [];

  let procCounter = 0;
  BRANDS.forEach((brand, brandIdx) => {
    const brandId = `brand-${pad2(brandIdx + 1)}`;
    brandNameById.set(brandId, brand.name);

    for (const procSeed of brand.processes) {
      procCounter += 1;
      const processId = `proc-${pad2(procCounter)}`;
      const proc: EngineProcess = {
        id: processId,
        brandId,
        type: procSeed.type,
        name: procSeed.name ?? null,
        calendarType: procSeed.calendarType,
        minCoverage: procSeed.minCoverage,
        dayOverrides: procSeed.dayOverrides.map((o) => ({ ...o })),
      };
      processes.push(proc);
      processById.set(processId, proc);

      for (const a of procSeed.assignments) {
        assignments.push({
          employeeId: empIdByEmail.get(a.email)!,
          processId,
          role: a.role,
        });
      }
    }
  });

  const leaves: EngineLeave[] = LEAVES.filter((l) => l.status === "APPROVED").map(
    (l) => ({
      employeeId: empIdByEmail.get(l.email)!,
      date: l.date,
      type: l.type,
    })
  );

  const holidays = new Set<string>(HOLIDAYS.map((h) => h.date));

  return {
    data: {
      employees,
      processes,
      assignments,
      leaves,
      holidays,
    },
    brandNameById,
    processById,
  };
}
