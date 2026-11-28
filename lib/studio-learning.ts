import { classroomResourcesFor, type ClassroomResource } from "./classroom-resources";
import lessons from "./revision-lessons.json";

export type StudyLevel = "simple" | "professional";
export type StudyAnswer = {
  answer: string;
  steps: string[];
  practice: string;
  resources: ClassroomResource[];
  diagram?: { title: string; steps: string[] };
  image?: { url: string; alt: string };
};

type Topic = {
  aliases: string[];
  simple: string;
  professional: string;
  steps: string[];
  practice: string;
  resources: ClassroomResource[];
  diagram: NonNullable<StudyAnswer["diagram"]>;
  image?: StudyAnswer["image"];
};

const topics: Topic[] = [
  {
    aliases: ["kubernetes", "k8s"],
    simple: "Kubernetes helps keep an app running across a group of computers. Imagine a library with two self-checkout kiosks. You ask for two working copies of the checkout app. If one copy disappears, Kubernetes arranges for a replacement. Each copy runs inside a Pod on a computer called a worker node.",
    professional: "Kubernetes reconciles the state you declare with the state it observes. For a stateless web service, a Deployment can request two replicas. Its ReplicaSet controller creates a replacement when a Pod is missing. The scheduler assigns the new Pod to a suitable node, and the kubelet on that node starts its containers. A readiness probe can keep traffic away until the new copy can serve requests.",
    steps: [
      "Set the desired number of app copies to two in the Deployment.",
      "When a Pod disappears, the ReplicaSet controller sees that the actual count has fallen below two.",
      "After scheduling and startup, check how many replicas are ready. A replacement may have to wait if the cluster is full.",
    ],
    practice: "Your clinic booking app requests three copies. Only two are running and both worker nodes are full. What will Kubernetes try to create, and what would you check before calling the app fully recovered?",
    diagram: { title: "Restoring a missing copy", steps: ["Two Pods requested", "One Pod disappears", "Controller creates a Pod", "A worker starts the replacement"] },
    image: { url: "/learning/kubernetes.svg", alt: "Kubernetes recovery diagram. A Deployment requests two Pods. When only one remains, the controller creates a replacement that can run when a worker has capacity." },
    resources: [
      { title: "Watch Microsoft explain how Kubernetes works", url: "https://learn.microsoft.com/en-us/shows/azure-videos/how-kubernetes-works" },
      { title: "Read the Kubernetes overview", url: "https://kubernetes.io/docs/concepts/overview/" },
      { title: "See how a Deployment maintains replicas", url: "https://kubernetes.io/docs/concepts/workloads/controllers/deployment/" },
    ],
  },
  {
    aliases: ["fundamentals of cloud computing", "cloud computing", "cloud fundamentals", "the cloud"],
    simple: "Cloud computing lets you use computers, storage, or software through a network when you need them. Imagine a school running an online quiz for one afternoon. It can rent computing capacity for the busy hour and release it afterward. Someone still has to decide who can open the quiz and how long to keep the results.",
    professional: "Cloud platforms expose shared infrastructure through on-demand services. A team can provision capacity for a workload, observe actual usage, and adjust it. The service model determines who maintains each layer. With a virtual machine, for example, the customer manages the guest operating system. The provider manages the physical host.",
    steps: ["Identify what the workload needs, such as computing time or file storage.", "Choose a service and assign an owner for access, monitoring, and recovery.", "Measure actual demand and release unused resources."],
    practice: "A school needs room for 300 students to take a quiz on Friday. Which resource could you scale down afterward? Which data should remain accessible?",
    diagram: { title: "A short-lived workload", steps: ["Request capacity", "Run the quiz", "Save the results", "Release spare capacity"] },
    resources: [
      { title: "Watch Microsoft introduce cloud computing", url: "https://learn.microsoft.com/en-us/shows/learn-azure/what-is-cloud-computing" },
      { title: "Study cloud concepts with Microsoft Learn", url: "https://learn.microsoft.com/en-us/training/paths/microsoft-azure-fundamentals-describe-cloud-concepts/" },
      { title: "Compare customer and provider responsibilities", url: "https://learn.microsoft.com/en-us/azure/security/fundamentals/shared-responsibility/" },
    ],
  },
  {
    aliases: ["cloud service models", "iaas", "paas", "saas", "infrastructure as a service", "platform as a service", "software as a service"],
    simple: "Suppose a school needs an attendance app. With Infrastructure as a Service (IaaS), the school rents a virtual computer and installs the software itself. With Platform as a Service (PaaS), it supplies its own app and the provider runs the platform. With Software as a Service (SaaS), it signs in to an attendance app the provider already runs.",
    professional: "The service model changes the operational boundary. In IaaS, the customer typically patches the guest OS and deploys the application. In PaaS, the provider maintains the platform while the customer owns its application code and configuration. In SaaS, the provider also operates the application. The organization still manages its data and access decisions under all three models.",
    steps: ["List which layers your team needs to customize.", "Identify who patches the operating system, maintains the application, and manages user access.", "Review the actual provider’s service terms before assigning operational ownership."],
    practice: "Your team can write a custom attendance app but has no one to patch servers. Which service model fits, and who must decide which teachers can see attendance?",
    diagram: { title: "What the school supplies", steps: ["IaaS: operating system and app", "PaaS: application code", "SaaS: users and settings"] },
    image: { url: "/learning/cloud-service-models.svg", alt: "A comparison of IaaS, PaaS, and SaaS shows how much of an attendance app and its infrastructure the school or its provider maintains." },
    resources: [
      { title: "Watch IBM compare SaaS with PaaS and IaaS", url: "https://www.youtube.com/watch?v=20QUNgFIrK0" },
      { title: "Compare all three cloud service models with Microsoft Learn", url: "https://learn.microsoft.com/en-us/training/modules/describe-cloud-service-types/" },
      { title: "Read about shared responsibility", url: "https://learn.microsoft.com/en-us/azure/security/fundamentals/shared-responsibility/" },
    ],
  },
  {
    aliases: ["container", "containers", "docker"],
    simple: "A container runs an application with the files and tools it expects. Imagine giving every school kitchen the same recipe kit. The kit is the image. Each kitchen that opens its own kit and starts cooking is like a running container. Containers on a host use that host’s operating-system kernel.",
    professional: "A container image packages application files, dependencies, and startup instructions. A container runtime uses that image to launch an isolated process. On Linux, containers share the host kernel. For a repeatable deployment, identify the exact image version and put data that must survive a replacement on durable storage.",
    steps: ["Choose a versioned image containing the application.", "Start two containers from it. Each has its own running process.", "Decide which data must survive after either container is removed."],
    practice: "You replace a clinic web app container with a new version. Where would you store an appointment record so it survives that replacement?",
    diagram: { title: "One image, two running copies", steps: ["Build an image", "Publish the version", "Start a container on each host"] },
    resources: [
      { title: "Watch Microsoft demonstrate containers and Docker", url: "https://learn.microsoft.com/en-us/shows/containers-with-dotnet-and-docker-for-beginners/whats-the-deal-with-dotnet-containers-containers-with-dotnet-for-beginners" },
      { title: "Build a containerized application with Docker", url: "https://learn.microsoft.com/en-us/training/modules/intro-to-containers/" },
    ],
  },
  {
    aliases: ["virtual machine", "virtual machines", "vm", "vms"],
    simple: "A virtual machine is a computer made with software. It has a share of a physical machine’s processing power and memory, its own operating system, and a disk. One physical server can run a Windows lab and a Linux lab at the same time. Each lab behaves like a separate computer.",
    professional: "A hypervisor divides a physical host’s resources among guest operating systems. For a cloud VM, you choose a machine size, disk, network configuration, and operating-system image. The guest still needs patching, access control, and a tested recovery procedure. Two VMs on one host can share a failure point.",
    steps: ["Choose the guest operating system and allocate CPU and memory.", "Attach storage and a network interface.", "Test both the application and its recovery on a separate failure domain."],
    practice: "A physical server loses power while it hosts both your primary and backup VMs. What placement change would make the application more resilient?",
    diagram: { title: "What runs on what", steps: ["Physical server", "Hypervisor assigns resources", "Guest operating system", "Application"] },
    resources: [
      { title: "Watch Microsoft introduce Azure virtual machines", url: "https://learn.microsoft.com/en-us/shows/learn-live/azure-core-iaas-study-hall-ep01-introduction-to-azure-virtual-machines" },
      { title: "Compare cloud infrastructure services", url: "https://learn.microsoft.com/en-us/training/paths/azure-fundamentals-describe-azure-architecture-services/" },
    ],
  },
  {
    aliases: ["domain name system", "dns"],
    simple: "DNS is the service that looks up information about a name. When you enter a website name, your browser needs an address to reach it. Think of looking up a shop’s street address before visiting. An address record gives the browser an IP address it can try.",
    professional: "A recursive resolver answers DNS queries from cached records or by consulting DNS servers. For an uncached address lookup, referrals can guide it from the root to the top-level domain and then to an authoritative server. The record’s time to live limits how long a cached result can be reused.",
    steps: ["A device asks its resolver for an address associated with a name.", "The resolver checks its cache and, when needed, looks up the authoritative answer.", "The client can then attempt a connection to the returned address."],
    practice: "A DNS lookup returns an address, yet the website still times out. Which part of the trip succeeded, and what would you check next?",
    diagram: { title: "From name to address", steps: ["Browser needs an address", "Resolver checks records", "Address returns", "Browser connects"] },
    resources: [
      { title: "Watch IBM explain DNS lookups", url: "https://www.youtube.com/watch?v=nyH0nYhMW9M" },
      { title: "Trace a DNS lookup with Cloudflare", url: "https://www.cloudflare.com/learning/dns/what-is-dns/" },
    ],
  },
  {
    aliases: ["amazon s3", "s3", "object storage"],
    simple: "Amazon S3 stores items called objects in containers called buckets. Think of a photo labeled for a school yearbook. The image is the object’s content. A name called a key tells S3 which object you want inside a bucket. Someone still needs permission to read it.",
    professional: "An S3 object is addressed by its bucket and key. The same key can exist in different buckets. In a versioned bucket, a version ID identifies a specific version. Give the application only the object actions it needs, and test access with its actual identity.",
    steps: ["Choose a bucket for the application.", "Assign an object key, such as yearbook/class-photo.jpg.", "Test retrieval with an allowed identity and check that an unrelated identity is denied."],
    practice: "Two school clubs each use a different bucket. Both upload team.jpg. What information would your app need to retrieve the right picture?",
    diagram: { title: "Finding one stored photo", steps: ["Select the bucket", "Specify the key", "Authorize the request", "Return the object"] },
    resources: [
      { title: "Watch Amazon S3 video tutorials", url: "https://aws.amazon.com/s3/videos/" },
      { title: "Read how Amazon S3 works", url: "https://docs.aws.amazon.com/AmazonS3/latest/userguide/Welcome.html" },
    ],
  },
  {
    aliases: ["identity and access management", "iam"],
    simple: "Identity and access management decides who is asking and what they may do. A hospital checks your badge when you arrive. A separate rule decides whether your badge opens the records room. A nurse and a billing clerk can both sign in successfully and still have different permissions.",
    professional: "Authentication establishes who or what is making a request. Authorization evaluates whether that identity may perform an action on a resource under the relevant conditions. A practical least-privilege test exercises both an allowed action and a closely related action that should be denied.",
    steps: ["Name the identity, such as an application role.", "Identify its action, resource, and any conditions in its policy.", "Test one expected allow and one expected denial, then record the evidence."],
    practice: "A photo app needs to read a single photo and must never delete it. Describe two tests that would demonstrate those permissions.",
    diagram: { title: "An access decision", steps: ["Identify the caller", "Check the request against policy", "Allow or deny"] },
    resources: [
      { title: "Watch IBM explain identity and access management", url: "https://www.youtube.com/watch?v=aNj36g7fSsU" },
      { title: "Read how AWS IAM works", url: "https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html" },
    ],
  },
];

function normalize(input: string) {
  return input.toLowerCase().replace(/\b(?:kubenetes|kubernet(?:e|s)?|kubernates|kuberentes|kuberntes|kubernets|kubernities|kuberneties)\b/g, "kubernetes")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

function hasTerm(text: string, term: string) {
  return (" " + text + " ").includes(" " + term + " ");
}

const ignored = new Set("a an the what which why does how and or for from at as me i you your it is in on of to with are about do that this can would could should please explain define learn study show watch video videos link links search simple simply pro professional professionally then example examples help need know tell give describe compare difference between works work basics exactly mean means meaning understand topic lesson really very us more like twelve year old level different one two step steps terms language english beginner beginners aged am m im 8 12 10 years".split(" "));
const words = (text: string) => normalize(text).split(" ").filter(word => word.length && !ignored.has(word));
type Lesson = (typeof lessons)[number];
const lessonIndex = lessons.map(lesson => ({
  lesson,
  title: new Set(words(lesson.title)),
  question: new Set(words(lesson.question)),
  body: new Set(words(lesson.explain)),
}));

export function matchedLesson(query: string): Lesson | undefined {
  const terms = [...new Set(words(query))];
  if (!terms.length) return;
  const simpleQuery = normalize(query);
  for (const { lesson } of lessonIndex) {
    if (simpleQuery === normalize(lesson.title) || simpleQuery === normalize(lesson.question)) return lesson;
  }
  let best = 0;
  let result: Lesson | undefined;
  for (const row of lessonIndex) {
    let score = 0;
    let matches = 0;
    for (const term of terms) {
      const weight = row.title.has(term) ? 4 : row.question.has(term) ? 3 : row.body.has(term) ? 1 : 0;
      score += weight;
      if (weight) matches++;
    }
    // Avoid presenting a whole lesson for a coincidental single word in its explanation.
    if (matches < Math.ceil(terms.length * 0.75) || score < 4 || score <= best) continue;
    best = score;
    result = row.lesson;
  }
  return result;
}

const contextual = /^(?:(?:please |can you )?(?:explain|describe|review|teach me|summarize|go over|show me)(?: this| the)?(?: lesson| topic)?(?: simply| again| in detail| to me)?|(?:give me )?(?:an example|a practice question|more detail)|this lesson|this topic)$/;
function resolveLesson(query: string, lessonId?: string) {
  const selected = lessonId && lessons.find(lesson => lesson.id === lessonId);
  return (selected && contextual.test(normalize(query))) ? selected : matchedLesson(query);
}

function topicsFor(query: string) {
  return topics.filter(topic => topic.aliases.some(alias => hasTerm(query, alias)));
}

function overviewTopic(query: string) {
  const text = normalize(query).replace(/\b(?:fundamentals|overview|introduction to|concepts)\b/g, " ").replace(/\s+/g, " ").trim();
  const matches = topicsFor(text);
  if (matches.length !== 1) return;
  const topic = matches[0];
  const remaining = topic.aliases.reduce((result, alias) => (" " + result + " ").replace(" " + alias + " ", " ").trim(), text);
  return words(remaining).length === 0 ? topic : undefined;
}

export function isOverviewTopic(query: string) {
  return Boolean(overviewTopic(query));
}

function uniqueResources(resources: ClassroomResource[]) {
  const seen = new Set<string>();
  return resources.filter(resource => {
    if (seen.has(resource.url)) return false;
    seen.add(resource.url);
    return true;
  });
}

export function searchStudyResources(query: string): ClassroomResource[] {
  const text = normalize(query);
  if (!text) return [];
  const topicLinks = topicsFor(text).flatMap(topic => topic.resources);
  const lesson = matchedLesson(text);
  const lessonLink = lesson ? [{ title: lesson.course + " · " + lesson.title, url: "/revision?lesson=" + encodeURIComponent(lesson.id) }] : [];
  return uniqueResources([...topicLinks, ...classroomResourcesFor(text), ...lessonLink]).slice(0, 6);
}

function resourcesForLesson(lesson: Lesson) {
  const link = { title: lesson.course + " · " + lesson.title, url: "/revision?lesson=" + encodeURIComponent(lesson.id) };
  const material = lesson.title + " " + lesson.explain.split("\n")[0];
  const topic = topicsFor(normalize(lesson.title))[0];
  const resources = uniqueResources([link, ...(topic?.resources || []), ...classroomResourcesFor(material)]);
  if (!resources.some(item => item.title.startsWith("Watch "))) {
    // Build a search only from the published course title. Private notes and questions stay local.
    resources.push({
      title: "Find videos on YouTube · " + lesson.title,
      url: "https://www.youtube.com/results?search_query=" + encodeURIComponent(lesson.title),
    });
  }
  return resources;
}

export function offlineStudyAnswer(query: string, level: StudyLevel, lessonId?: string): StudyAnswer | null {
  const normalized = normalize(query);
  if (!normalized) return null;
  // A saved overview can answer a definition. A more specialized question requires the live coach.
  const topic = overviewTopic(query);
  if (topic) {
    return { answer: topic[level], steps: topic.steps, diagram: topic.diagram, image: topic.image, resources: topic.resources, practice: topic.practice };
  }
  const lesson = resolveLesson(query, lessonId);
  if (!lesson) return null;
  const paragraphs = lesson.explain.split(/\n\s*\n/).filter(Boolean);
  const asksRecall = normalize(lesson.question) === normalized;
  return {
    answer: asksRecall ? lesson.answer : (level === "simple" ? paragraphs[0] : paragraphs.join("\n\n")),
    steps: asksRecall ? [] : [lesson.question, lesson.answer],
    practice: lesson.practice,
    resources: resourcesForLesson(lesson),
  };
}

export function enrichStudyAnswer(answer: StudyAnswer, query: string, lessonId?: string): StudyAnswer {
  const matches = topicsFor(normalize(query));
  const topic = matches.length === 1 ? matches[0] : undefined;
  const selected = lessonId && lessons.find(lesson => lesson.id === lessonId);
  const lesson = selected || matchedLesson(query);
  const relevantLesson = lesson && (!topic || topic.aliases.some(alias => hasTerm(normalize(lesson.title), alias)));
  const overview = overviewTopic(query);
  const related = classroomResourcesFor(normalize(query));
  const local = topic?.resources || [];
  const links = uniqueResources([...(overview ? [...local, ...related] : [...related, ...local]), ...answer.resources, ...(relevantLesson ? resourcesForLesson(lesson) : [])]);
  return {
    ...answer,
    resources: links.slice(0, 6),
    diagram: answer.diagram || overview?.diagram,
    image: answer.image || overview?.image,
  };
}
