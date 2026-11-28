export type ClassroomResource = { title: string; url: string };

type StudyLink = ClassroomResource & {
  topics: string[];
  format?: 'video' | 'certification';
};

// Each destination is maintained by the named educator, publisher, or certifying body.
const links: StudyLink[] = [
  {
    title: 'Compare Kubernetes readiness, liveness and startup probes',
    url: 'https://kubernetes.io/docs/concepts/workloads/pods/probes/',
    topics: ['readiness probe', 'readiness probes', 'liveness probe', 'liveness probes', 'startup probe', 'startup probes', 'kubernetes probes'],
  },
  {
    title: 'Follow a Kubernetes rolling update and rollback',
    url: 'https://kubernetes.io/docs/tasks/run-application/update-deployment-rolling/',
    topics: ['kubernetes rollback', 'kubernetes rollout', 'rolling update', 'rolling updates', 'kubectl rollout'],
  },
  {
    title: 'Watch Microsoft demonstrate Linux file permissions',
    url: 'https://learn.microsoft.com/en-us/shows/bash-for-beginners/how-to-modify-file-permissions-in-bash-12-of-20-bash-for-beginners',
    topics: ['linux file permissions', 'linux permissions', 'bash permissions', 'chmod', 'chown'],
    format: 'video',
  },
  {
    title: 'Watch Amazon S3 video tutorials',
    url: 'https://aws.amazon.com/s3/videos/',
    topics: ['s3', 'simple storage service', 'object storage', 's3 bucket'],
    format: 'video',
  },
  {
    title: 'Practice storing and retrieving a file in Amazon S3',
    url: 'https://aws.amazon.com/s3/getting-started/',
    topics: ['s3', 'simple storage service', 'object storage', 's3 bucket'],
  },
  {
    title: 'Learn how AWS IAM permissions work',
    url: 'https://docs.aws.amazon.com/IAM/latest/UserGuide/getting-started-reduce-permissions.html',
    topics: ['iam', 'least privilege', 'aws identity', 'aws permissions', 'aws roles'],
  },
  {
    title: 'Build your first AWS Lambda function',
    url: 'https://docs.aws.amazon.com/lambda/latest/dg/getting-started.html',
    topics: ['lambda', 'serverless function', 'aws serverless'],
  },
  {
    title: 'Compare cloud cost decisions with the AWS Cost Optimization Pillar',
    url: 'https://docs.aws.amazon.com/wellarchitected/latest/cost-optimization-pillar/',
    topics: ['finops', 'cost optimization', 'cloud costs', 'cloud cost', 'cost estimate', 'overspending'],
  },
  {
    title: 'Plan recovery objectives with the AWS Reliability Pillar',
    url: 'https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/plan-for-disaster-recovery-dr.html',
    topics: ['disaster recovery', 'rpo', 'rto', 'recovery point', 'recovery time', 'backup', 'backups'],
  },
  {
    title: 'Start with the AWS Cloud Practitioner exam guide',
    url: 'https://aws.amazon.com/certification/certified-cloud-practitioner/',
    topics: ['cloud practitioner', 'clf c02', 'aws certification', 'aws certifications', 'aws certificate'],
    format: 'certification',
  },
  {
    title: 'Review the AWS Solutions Architect Associate exam domains',
    url: 'https://aws.amazon.com/certification/certified-solutions-architect-associate/',
    topics: ['solutions architect', 'saa c03', 'aws architect'],
    format: 'certification',
  },
  {
    title: 'Explore AWS courses in Skill Builder',
    url: 'https://aws.amazon.com/training/digital/',
    topics: ['aws', 'skill builder', 'amazon web services'],
  },
  {
    title: 'Watch Microsoft demonstrate Key Vault and managed identities',
    url: 'https://learn.microsoft.com/en-us/shows/devops-lab/microsoft-identity-next-level-security-with-secretless-apps',
    topics: ['key vault', 'vault secrets', 'managed identity', 'managed identities', 'secretless'],
    format: 'video',
  },
  {
    title: 'Practice assigning and evaluating an Azure Policy',
    url: 'https://learn.microsoft.com/en-us/azure/governance/policy/tutorials/create-and-manage',
    topics: ['azure policy', 'policy assignment', 'policy initiative', 'resource tags', 'azure governance'],
  },
  {
    title: 'Study Azure architecture with Microsoft Learn',
    url: 'https://learn.microsoft.com/en-us/training/paths/azure-fundamentals-describe-azure-architecture-services/',
    topics: ['azure', 'azure architecture', 'azure fundamentals', 'resource group'],
  },
  {
    title: 'Review Microsoft’s AZ-900 exam objectives',
    url: 'https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/az-900',
    topics: ['az 900', 'azure fundamentals', 'azure certification'],
    format: 'certification',
  },
  {
    title: 'Understand Google Cloud Monitoring metrics and alerts',
    url: 'https://docs.cloud.google.com/monitoring/docs/monitoring-overview',
    topics: ['cloud monitoring', 'google cloud monitoring', 'monitoring metrics', 'gcp monitoring', 'gcp alerts', 'gcp observability'],
  },
  {
    title: 'Explore the Google Cloud Digital Leader exam guide',
    url: 'https://cloud.google.com/learn/certification/cloud-digital-leader',
    topics: ['digital leader', 'google cloud certification', 'gcp certification'],
    format: 'certification',
  },
  {
    title: 'Trace a DNS lookup with Cloudflare’s diagrams',
    url: 'https://www.cloudflare.com/learning/dns/what-is-dns/',
    topics: ['dns', 'domain name', 'resolver', 'nameserver'],
  },
  {
    title: 'Look up private IPv4 address blocks in RFC 1918',
    url: 'https://www.rfc-editor.org/rfc/rfc1918',
    topics: ['rfc 1918', 'private ip', 'private addressing', 'private ipv4', 'private address'],
  },
  {
    title: 'Read packet captures with the Wireshark User’s Guide',
    url: 'https://www.wireshark.org/docs/wsug_html_chunked/',
    topics: ['wireshark', 'packet capture', 'pcap', 'display filter', 'tcp conversation'],
  },
  {
    title: 'Interpret a successful Windows logon with Microsoft',
    url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4624',
    topics: ['4624', 'logon', 'windows event', 'event viewer', 'group policy auditing'],
  },
  {
    title: 'Correlate a Windows logoff with its logon ID',
    url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4634',
    topics: ['4634', 'logoff', 'logon id'],
  },
  {
    title: 'Practice defensive investigations in the HTB Academy SOC Analyst path',
    url: 'https://academy.hackthebox.com/path/preview/soc-analyst',
    topics: ['hack the box', 'htb', 'soc analyst', 'siem', 'security operations', 'intrusion detection'],
  },
  {
    title: 'Explore Google’s Cybersecurity Certificate on Coursera',
    url: 'https://www.coursera.org/professional-certificates/google-cybersecurity',
    topics: ['google cybersecurity', 'cybersecurity certificate', 'coursera cybersecurity', 'cybersecurity career'],
    format: 'certification',
  },
  {
    title: 'Practice Google IT Automation with Python on Coursera',
    url: 'https://www.coursera.org/professional-certificates/google-it-automation',
    topics: ['python', 'coursera', 'google it automation', 'automation with python'],
  },
  {
    title: 'Explore examples in the official Python tutorial',
    url: 'https://docs.python.org/3/tutorial/',
    topics: ['python', 'python list', 'python dictionary', 'python exception', 'python module'],
  },
  {
    title: 'Practice the Linux command line with Ubuntu',
    url: 'https://ubuntu.com/tutorials/command-line-for-beginners',
    topics: ['linux', 'bash', 'ubuntu', 'shell command', 'command line'],
  },
  {
    title: 'Follow a continuous integration workflow with GitHub Actions',
    url: 'https://docs.github.com/en/actions/get-started/understand-github-actions',
    topics: ['github actions', 'ci cd', 'continuous integration', 'devsecops', 'workflow automation'],
  },
  {
    title: 'Learn how Terraform plans infrastructure changes',
    url: 'https://developer.hashicorp.com/terraform/intro',
    topics: ['terraform', 'infrastructure as code', 'iac'],
  },
  {
    title: 'Use the NIST Cybersecurity Framework quick-start guide',
    url: 'https://csrc.nist.gov/pubs/sp/1300/final',
    topics: ['nist csf', 'cybersecurity framework', 'csf 2', 'cyber risk management'],
  },
  {
    title: 'Review incident response with NIST SP 800-61 Rev. 3',
    url: 'https://csrc.nist.gov/pubs/sp/800/61/r3/final',
    topics: ['incident response', 'containment', '800 61', 'incident recovery', 'incident handling'],
  },
  {
    title: 'Map cloud controls with the CSA Cloud Controls Matrix',
    url: 'https://cloudsecurityalliance.org/research/cloud-controls-matrix',
    topics: ['csa', 'ccm', 'cloud controls matrix', 'control mapping', 'cloud compliance'],
  },
  {
    title: 'Read the HHS overview of the HIPAA Security Rule',
    url: 'https://www.hhs.gov/hipaa/for-professionals/security/index.html',
    topics: ['hipaa', 'protected health information', 'ephi', 'hipaa security rule'],
  },
  {
    title: 'Check HIMSS CAHIMS exam topics and eligibility',
    url: 'https://www.himss.org/certifications/cahims',
    topics: ['cahims', 'himss', 'healthcare it certification'],
    format: 'certification',
  },
  {
    title: 'Open a new study note in your Google Docs account',
    url: 'https://docs.google.com/create',
    topics: ['google docs', 'google doc', 'study notebook', 'create a study note'],
  },
  {
    title: 'Watch Arewa Cyber Warrior (ACW360) on YouTube',
    url: 'https://www.youtube.com/@arewacyberwarrior',
    topics: ['acw360', 'acw 360', 'arewa cyber warrior'],
    format: 'video',
  },
];

function searchable(text: string): string {
  return ' ' + text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
}

export function classroomResourcesFor(query: string): ClassroomResource[] {
  const words = searchable(query);
  const wantsVideo = /\b(?:video|videos|watch|visual|show me)\b/.test(words);
  const wantsExam = /\b(?:exam|certification|certifications|certificate|certified)\b/.test(words);

  return links.map(link => {
    // Prefer a specific topic such as "Azure Policy" over a generic provider match.
    const matches = link.topics.filter(topic => words.includes(' ' + topic + ' '));
    const topical = matches.reduce((score, term) => Math.max(score, term.split(' ').length), 0);
    const preferred = (link.format === 'video' && wantsVideo) || (link.format === 'certification' && wantsExam);
    return { link, score: topical ? topical * 4 + matches.length + Number(preferred) * 2 : 0 };
  })
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ link }) => ({ title: link.title, url: link.url }));
}
