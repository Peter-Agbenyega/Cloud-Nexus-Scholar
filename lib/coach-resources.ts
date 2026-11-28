import type { ClassroomResource } from "./classroom-resources";
import { searchLearnCatalog } from "./learn-catalog";
import { enrichStudyAnswer, isOverviewTopic, type StudyAnswer } from "./studio-learning";

type Context = { question: string; lessonId?: string; history: { role: string; content: string }[] };

// Only recognizable public study terms are sent automatically to a second service.
// Other subjects can be searched by the learner. No document or conversation is passed to Learn.
const catalogVocabulary = new Set(`
access account accounts active address addressing administration administrator advanced agent agents ai aks algorithm analysis analytics and api apis
app application applications architecture as asynchronous at authentication authorization automated automation availability azure
backup backups balance balancer balancing bandwidth bash batch beginner beginners best binary block blocks bucket buckets built business
cache caches caching capacity certificate certificates certification chain change changes check checks ci cidr class classes cli clinical cloud cluster clusters code coding collection command commands
communication comparison compliance compute computer computers computing concurrency confidential configuration configure connection connectivity consistent container containers containerization continuous control controller controllers controls core cost costs cpu create credential credentials cryptography csf csv cyber cybersecurity
data database databases dataset decision declarative defense defender delete delivery denial dependencies dependency deploy deployment deployments design detection development devops devsecops dictionary digital directory disaster disk dispatcher distributed distribution dns docker domain
egress ehr elasticity electronic encryption endpoint endpoints engineering enterprise entry environment error event events examples explanation
failure failover federated federation file files filesystem filter filtering firewall firewalls flow forensic forensics framework frameworks free function functions fundamentals
gateway gateways general generation generative git github governance graph group groups guide
hardening hardware hash health healthcare helm high hipaa host hosting hosts how html http https hybrid hypervisor
iaas iam identity image images implementation in incident infrastructure ingress installation integration integrity intelligence introduction inventory io ip ipv4 ipv6 isolation
java javascript job jobs json jwt kernel key keys kubelet kubectl kubernetes
lambda language large latency layer layers leader least lifecycle limit limits line linux list liveness load local log logging logical logon logs loss
machine machines managed management memory message messages metadata metrics microservice microservices microsoft model models modules monitoring multi multifactor
namespace namespaces nat native network networking networks node nodes normalization notification nsg
oauth object objects observability of on open operating optimization orchestration organization overview ownership
paas packet packets password passwords patch patching path performance permission permissions physical pipeline pipelines platform platforms pod pods policies policy port ports powershell
practice practices pricing principle principles private privilege privileged probe probes process processing processes professional programming project projects protection protocol protocols provisioning proxy public python
queue queues rbac read readiness reconciliation record records recovery redundancy reference registry relational reliability replication replica replicas replicaset repository research resilience resiliency resolution resource resources response rest retention retrieval risk role roles rollback rotation route router rules runtime
saas safety scale scaler scales scaling scanning scheduler scheduling schema script scripting search secrets secure security segmentation server serverless servers service services session settings shared shell signing snapshot snapshots software solution source sql ssh ssl stack standard state static status storage streaming structure structures subnet subnetting subnets supply synchronization system systems
table tables tcp technical techniques telemetry terraform test testing the theory threshold tls to token tokens tools topology tracing traffic training transfer transport troubleshooting trust tutorial types typescript
ubuntu udp update updates user users validation vault vaults vector verification version versioning virtual virtualization vm vms vnet volume volumes vs vulnerability
web webhook website windows with workload workloads write yaml zero zone zones
amazon aws s3 ec2 ebs rds route53 vpc vpcs dynamodb cloudformation cloudfront cloudtrail cloudwatch sagemaker eks fargate
google gcp gke gemini bigquery iam gcs nist iso api mitre hipaa fhir ca himss cahims ehr emr
`.trim().split(/\s+/));

const followUp = /^(?:please\s+)?(?:why|how so|go deeper|go on|continue|tell me more|explain (?:it|this|that)(?: again| further)?|(?:can you )?give (?:me )?(?:an? |another )?example|(?:can you )?(?:show|send) (?:me )?(?:a |the )?(?:video|link)|what happens next)[\s.!?]*$/i;

function publicSubject(value?: string | null) {
  if (typeof value !== "string") return "";
  const subject = value.trim().replace(/\s+/g, " ");
  if (subject.length < 2 || subject.length > 90 || subject.split(" ").length > 10) return "";
  // Ignore URLs, identifiers, pasted text and command syntax, even if the provider returns them.
  return /^[\p{L}][\p{L}\p{M}\p{N} +#–-]*$/u.test(subject) && !/\d{4,}|-{2}|[a-z\d]-[a-z\d]+-[a-z\d]+/i.test(subject) ? subject : "";
}

function automaticallySearchable(subject: string) {
  return subject.toLowerCase().split(/[\s–-]+/).every(term => catalogVocabulary.has(term));
}

function deduplicate(items: ClassroomResource[]) {
  return items.filter((item, index) => items.findIndex(other => other.url === item.url) === index);
}

function video(resource: ClassroomResource) {
  return /youtube\.com\/(watch\?|@)|\/shows\/|\/videos\//.test(resource.url);
}

function topicSearch(subject: string, videos: boolean): ClassroomResource {
  const url = videos ? new URL("https://www.youtube.com/results") : new URL("https://www.google.com/search");
  url.searchParams.set(videos ? "search_query" : "q", subject);
  return { title: (videos ? "Search YouTube for videos · " : "Search the web for readings · ") + subject, url: url.href };
}

export async function enrichCoachResources(answer: StudyAnswer, context: Context, suggestedTopic?: string | null, signal?: AbortSignal): Promise<StudyAnswer> {
  const topic = publicSubject(suggestedTopic);
  // An older provider response may omit a subject. Use prior questions only to select local links.
  const previous = !topic && followUp.test(context.question.trim())
    ? context.history.filter(turn => turn.role === "user" && !followUp.test(turn.content.trim())).at(-1)?.content
    : undefined;
  // For an explicit definition, keep the exact illustrated lesson even if the model expands its subject.
  const overview = isOverviewTopic(context.question);
  const query = overview ? context.question : topic || previous || context.question;
  const enriched = enrichStudyAnswer(answer, query, topic ? undefined : context.lessonId);
  if (!topic || ((overview || isOverviewTopic(topic)) && enriched.resources.some(video))) return enriched;

  let live: ClassroomResource[] = [];
  if (automaticallySearchable(topic)) {
    const timeout = AbortSignal.timeout(2500);
    live = await searchLearnCatalog(topic, signal ? AbortSignal.any([signal, timeout]) : timeout).catch(() => []);
  }
  const materials = deduplicate([...live.slice(0, 2), ...enriched.resources.slice(0, 2), ...live.slice(2), ...enriched.resources.slice(2)]);
  // If there is no specific match, offer a search explicitly labeled with what it will send.
  // A generic background video is still useful, but leave room for a targeted search.
  const options: ClassroomResource[] = [];
  if (!live.some(video) && !materials.some(item => video(item) && item.title.toLowerCase().includes(topic.toLowerCase()))) options.push(topicSearch(topic, true));
  if (!materials.some(item => !video(item) && !item.url.startsWith("/") && !item.url.includes("/results?"))) options.push(topicSearch(topic, false));
  return { ...enriched, resources: [...materials.slice(0, 6 - options.length), ...options] };
}
