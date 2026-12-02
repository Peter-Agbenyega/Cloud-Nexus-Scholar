/** Authored classroom pages. Each source is scoped to the lesson it supports. */
export const subjects = [
  { id: "networking", label: "Networking" },
  { id: "python", label: "Python" },
  { id: "linux", label: "Linux" },
  { id: "ethical-hacking", label: "Ethical Hacking" },
  { id: "cahims", label: "CAHIMS" },
] as const;

export type SubjectId = (typeof subjects)[number]["id"];

export interface GuidedLesson {
  id: string;
  subjectId: SubjectId;
  section: string;
  title: string;
  plain: string;
  analogy: string;
  professional: string;
  check: {
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  };
  related: string[];
  sources: { title: string; url: string }[];
  image?: {
    src: string;
    alt: string;
    caption: string;
    credit: string;
    sourceUrl: string;
    license: string;
    licenseUrl: string;
  };
}

const switchingGuide = {
  title: "Juniper · Layer 2 forwarding tables",
  url: "https://www.juniper.net/documentation/us/en/software/junos/multicast-l2/topics/topic-map/layer-2-forwarding-tables.html",
};

export const guidedLessons: GuidedLesson[] = [
  {
    id: "network-switches",
    subjectId: "networking",
    section: "Ethernet essentials",
    title: "Understanding Network Switches",
    plain: "Your laptop wants to print a drawing. Both the laptop and the printer have cables plugged into a switch. The switch learns where each device is connected. Once it knows the printer’s port, it can send the piece of your print job straight there.",
    analogy: "Picture a school office with a mail slot for each classroom. A note from Room 4 arrives with Maya’s name on it. The office remembers where Maya’s notes come from. When another class sends a note back to Maya, the office knows which slot to use.",
    professional: "An Ethernet switch learns the source MAC address of an incoming frame and records its port within that VLAN. It looks up the destination MAC address to make a forwarding decision. If a unicast destination is unknown, the switch normally floods the frame to the other eligible ports in the same VLAN. Once the destination replies, the switch can learn its location too.",
    check: {
      question: "A laptop on port 2 sends a frame to a printer. The switch already knows the printer is on port 7 in the same VLAN. Where does the switch send the frame?",
      options: ["Every port in the building", "Port 7", "Back to port 2"],
      correctIndex: 1,
      explanation: "The printer’s destination MAC address matches the entry for port 7, so the switch forwards the frame on that port.",
    },
    related: ["mac-addresses", "ethernet-frames"],
    sources: [
      { title: "Cisco · Network Switches 101 (video)", url: "https://www.youtube.com/watch?v=q3GMHEXoGyA" },
      switchingGuide,
    ],
    image: {
      src: "/learning/network-switches.webp",
      alt: "Two stacked network switches with numbered ports. Blue, gray and black Ethernet cables plug into some sockets while others are empty.",
      caption: "Follow a blue cable to its numbered socket. Each socket is a port where the switch can send or receive Ethernet frames.",
      credit: "Network switches · Jon “ShakataGaNai” Davis · resized and converted to WebP",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Network_switches.jpg",
      license: "CC BY-SA 3.0",
      licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    },
  },
  {
    id: "mac-addresses",
    subjectId: "networking",
    section: "Ethernet essentials",
    title: "Reading MAC Addresses",
    plain: "An Ethernet message carries two labels. One says which network interface sent it, and the other says which interface should receive it on this local network. Those labels are called MAC addresses.",
    analogy: "Imagine returning a lost lunchbox. The name on the box tells you who should get it. The classroom where you last saw that student tells you where to take it. A switch keeps a similar list of addresses and ports.",
    professional: "A typical Ethernet MAC address is 48 bits, often written as six pairs of hexadecimal digits. A switch learns a source address from the port on which a frame arrives. Its forwarding table associates an address with a port and VLAN. Dynamic entries can age out or change as devices move.",
    check: {
      question: "A frame arrives on port 3 with source address A and destination address B. What can the switch learn directly from that arrival?",
      options: ["Address A is reachable through port 3.", "Address B is reachable through port 3.", "Both devices are on port 3."],
      correctIndex: 0,
      explanation: "The source address identifies the sender of this frame. The destination field alone does not tell the switch where the recipient is connected.",
    },
    related: ["network-switches", "ethernet-frames"],
    sources: [switchingGuide],
  },
  {
    id: "ethernet-frames",
    subjectId: "networking",
    section: "Ethernet essentials",
    title: "Inside an Ethernet Frame",
    plain: "When a computer sends data across an Ethernet link, it wraps a piece of that data in a frame. The frame carries the local delivery addresses and a value the receiver can check for damage in transit.",
    analogy: "An envelope carries a delivery address, a return address and a letter inside. The addresses help the mailroom move the envelope. The letter is the part the recipient really wanted.",
    professional: "An Ethernet II frame contains a destination MAC address, a source MAC address, an EtherType field, a payload and a frame check sequence (FCS). EtherType identifies the protocol carried in the payload. The receiver can use the FCS to detect transmission errors. The FCS provides no proof of the sender’s identity.",
    check: {
      question: "Which field helps a receiver notice that bits in an Ethernet frame were damaged in transit?",
      options: ["The source MAC address", "The EtherType", "The frame check sequence"],
      correctIndex: 2,
      explanation: "The receiver calculates a check value and compares it with the FCS carried in the frame. A mismatch indicates a damaged frame.",
    },
    related: ["network-switches", "mac-addresses"],
    sources: [{ title: "Wireshark · Ethernet frame format", url: "https://wiki.wireshark.org/ethernet" }],
  },
  {
    id: "python-lists",
    subjectId: "python",
    section: "Working with data",
    title: "Keeping Items in a Python List",
    plain: "Imagine writing down the names of the computers you look after. A Python list keeps the names in order. You can look up the first one, add a new one, or replace a name when a computer changes.",
    analogy: "Think of train cars lined up on a track. Each car has a place in the line. In Python, the first place has the number zero, and attaching a car at the end leaves the earlier cars in the same order.",
    professional: "A list is a mutable, ordered sequence. With hosts = ['web', 'db'], hosts[0] returns 'web'. Calling hosts.append('cache') adds one item to the end, so hosts[2] now returns 'cache'.",
    check: {
      question: "If hosts = ['web', 'db'], which expression returns 'db'?",
      options: ["hosts[0]", "hosts[1]", "hosts[2]"],
      correctIndex: 1,
      explanation: "Python starts indexing at zero. The second item therefore has index 1.",
    },
    related: [],
    sources: [{ title: "Python documentation · Lists", url: "https://docs.python.org/3/tutorial/introduction.html#lists" }],
  },
  {
    id: "linux-permissions",
    subjectId: "linux",
    section: "System foundations",
    title: "Reading Linux File Permissions",
    plain: "You might want a teammate to read a report while keeping editing rights for yourself. Linux file permissions let you give different kinds of access to the file’s owner, its group and everyone else.",
    analogy: "Think of three passes for a shared notebook. One goes to the writer, another to the project group, and another to visitors. Each pass lists what its holder may do with that notebook.",
    professional: "In the basic Unix mode bits for a regular file, r grants read access, w grants write access and x permits execution. The triplets appear in owner, group and other order. For rw-r-----, the owner can read and write, a matching group member can read, and others receive no access through these bits.",
    check: {
      question: "In rw-r-----, what can a group member who is not the owner do under these basic mode bits?",
      options: ["Read and write", "Execute", "Read"],
      correctIndex: 2,
      explanation: "The middle triplet is r--. Only its read bit is set.",
    },
    related: [],
    sources: [{ title: "GNU Coreutils · File mode structure", url: "https://www.gnu.org/software/coreutils/manual/html_node/Mode-Structure.html" }],
  },
  {
    id: "windows-logon-events",
    subjectId: "ethical-hacking",
    section: "Defensive observation",
    title: "Interpreting a Windows Sign-in",
    plain: "A Windows computer can keep a record when an account signs in. Reading that record can help you answer a small, precise question about what happened. Understanding why it happened takes more evidence.",
    analogy: "A badge reader records when a badge opens a door. To understand a late visit, a supervisor might also check which door it was and whether maintenance was scheduled that night.",
    professional: "When successful logon auditing is enabled, Security event 4624 records the creation of a logon session on the accessed host. Review the New Logon account, logon type and available network fields. A type 3 network logon can occur during ordinary access to a shared resource. Compare it with the host’s expected use before drawing a conclusion.",
    check: {
      question: "An approved file server records event 4624 with logon type 3. What can you conclude from that event alone?",
      options: ["The server recorded a successful network logon.", "Someone sat at the server’s keyboard.", "A file was stolen."],
      correctIndex: 0,
      explanation: "Type 3 describes a network logon. To establish what the account accessed, you would need additional authorized records.",
    },
    related: [],
    sources: [{ title: "Microsoft Learn · Windows event 4624", url: "https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4624" }],
  },
  {
    id: "patient-matching",
    subjectId: "cahims",
    section: "Health information systems",
    title: "Matching Patient Records",
    plain: "Two people can have the same name. When a clinic receives a result, staff need a reliable way to match it to the right person. They can compare several details and ask for a review when the match is uncertain.",
    analogy: "Two books at a library can have the same title. Comparing the author and edition helps a librarian find the exact book that was requested.",
    professional: "Patient matching links records that refer to the same individual within or across health systems. Demographic fields such as name and date of birth can be used together. A mistaken link can mix two people’s clinical histories. Ambiguous matches should follow the organization’s identity-review process.",
    check: {
      question: "Two records have the same name but different birth dates. What is the best next step?",
      options: ["Merge them immediately.", "Use the approved review process to verify the match.", "Select the more recent record automatically."],
      correctIndex: 1,
      explanation: "The conflicting details need review. A shared name alone does not establish that two records belong to the same person.",
    },
    related: [],
    sources: [{ title: "ONC · Patient identity and record matching", url: "https://healthit.gov/standards-and-technology/patient-identity-and-patient-record-matching" }],
  },
];

export function guidedLessonById(id: string): GuidedLesson | undefined {
  return guidedLessons.find((lesson) => lesson.id === id);
}
