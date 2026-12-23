import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Bell,
  Boxes,
  Check,
  ChevronDown,
  CircleDot,
  CircleHelp,
  Cloud,
  Database,
  HardDrive,
  KeyRound,
  LayoutDashboard,
  LockKeyhole,
  Network,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Server,
  Workflow,
} from 'lucide-react';

type ResourceCategory = 'AI & ML' | 'Storage & Database' | 'Compute' | 'Networking' | 'Security';
type Resource = {
  id: string;
  name: string;
  category: ResourceCategory;
  description: string;
  icon: typeof Cloud;
  fields?: { key: string; label: string; value: string; type?: 'text' | 'select'; options?: string[] }[];
  sensitiveNote?: string;
};
type PreviewRequest = {
  requestId: string;
  createdAt: string;
  projectName: string;
  environment: string;
  region: string;
  resourceIds: string[];
  createIam: boolean;
  enableLogs: boolean;
  requestStatus: string;
  localPreview: boolean;
  resourceStatuses?: Record<string, string>;
  errorMessage?: string;
  terraformOutputs?: Record<string, unknown>;
  teamId?: string;
  teamName?: string;
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '');

const resources: Resource[] = [
  { id: 'bedrock', name: 'Amazon Bedrock', category: 'AI & ML', description: 'Build generative AI applications with foundation models.', icon: Sparkles, fields: [{ key: 'model', label: 'Foundation model', value: 'Select a model', type: 'select' }] },
  { id: 'sagemaker', name: 'SageMaker AI', category: 'AI & ML', description: 'Build, train, and deploy machine learning models.', icon: Workflow, fields: [{ key: 'instance', label: 'Instance type', value: 'ml.m5.large', type: 'select' }] },
  { id: 's3', name: 'Amazon S3', category: 'Storage & Database', description: 'Scalable object storage with secure defaults.', icon: HardDrive, fields: [{ key: 'bucket', label: 'Bucket name', value: '' }, { key: 'versioning', label: 'Versioning', value: 'Enabled', type: 'select' }] },
  { id: 'dynamodb', name: 'Amazon DynamoDB', category: 'Storage & Database', description: 'Managed NoSQL database for your application.', icon: Database, fields: [{ key: 'table', label: 'Table name', value: '' }, { key: 'billing', label: 'Capacity mode', value: 'On-demand', type: 'select' }] },
  { id: 'rds_aurora', name: 'RDS Aurora PostgreSQL', category: 'Storage & Database', description: 'Managed relational database compatible with PostgreSQL.', icon: Database, sensitiveNote: 'No password is entered or sent from this form. RDS generates and manages the master password in AWS Secrets Manager.', fields: [{ key: 'database_name', label: 'Initial database name', value: 'appdb' }, { key: 'master_username', label: 'Master username', value: 'app_admin' }, { key: 'instance_class', label: 'Instance class', value: 'db.t4g.medium', type: 'select', options: ['db.t4g.medium', 'db.t4g.large', 'db.r6g.large'] }, { key: 'password_management', label: 'Master password storage', value: 'Managed by AWS Secrets Manager', type: 'select', options: ['Managed by AWS Secrets Manager'] }] },
  { id: 'opensearch', name: 'OpenSearch Serverless', category: 'Storage & Database', description: 'Search and analytics without managing clusters.', icon: Search, fields: [{ key: 'collection', label: 'Collection name', value: '' }] },
  { id: 'lambda', name: 'AWS Lambda', category: 'Compute', description: 'Run event-driven code without managing servers.', icon: Boxes, fields: [{ key: 'runtime', label: 'Runtime', value: 'Python 3.12', type: 'select' }] },
  { id: 'ec2', name: 'Amazon EC2', category: 'Compute', description: 'Virtual compute capacity for your workloads.', icon: Server, fields: [{ key: 'instance', label: 'Instance type', value: 't3.medium', type: 'select' }] },
  { id: 'vpc', name: 'Amazon VPC', category: 'Networking', description: 'Isolated network with configurable subnets.', icon: Network, fields: [{ key: 'cidr', label: 'VPC CIDR', value: '10.20.0.0/16' }, { key: 'nat', label: 'NAT gateway', value: 'Single NAT gateway', type: 'select' }] },
  { id: 'kms', name: 'AWS KMS', category: 'Security', description: 'Encryption keys for your application resources.', icon: KeyRound, fields: [{ key: 'key', label: 'Key type', value: 'Symmetric', type: 'select' }] },
  { id: 'iam', name: 'IAM roles & policies', category: 'Security', description: 'Create workload roles with scoped permissions.', icon: ShieldCheck, fields: [{ key: 'roles', label: 'Role strategy', value: 'Create service roles', type: 'select' }] },
  { id: 'secretsmanager', name: 'AWS Secrets Manager', category: 'Security', description: 'Store application credentials without putting secrets in code.', icon: LockKeyhole, fields: [{ key: 'secret_name', label: 'Secret name', value: '' }, { key: 'encryption', label: 'Encryption', value: 'AWS KMS', type: 'select', options: ['AWS KMS'] }] },
];

const resourceGuides: Record<string, { teamUsage: string; arnFormat: string }> = {
  bedrock: { teamUsage: 'Use the approved model ID with the Bedrock Runtime SDK. Grant the application workload role access to only the approved model and region.', arnFormat: 'arn:aws:bedrock:<region>::foundation-model/<model-id>' },
  sagemaker: { teamUsage: 'Use the endpoint name with the SageMaker Runtime SDK. Call it from an authorized workload role and keep the endpoint in the approved network boundary.', arnFormat: 'arn:aws:sagemaker:<region>:<account-id>:endpoint/<endpoint-name>' },
  s3: { teamUsage: 'Use the bucket name with the AWS SDK. Give the application role access only to required prefixes and operations; keep public access blocked.', arnFormat: 'arn:aws:s3:::<bucket-name>' },
  dynamodb: { teamUsage: 'Use the table name with the DynamoDB SDK. Grant the application role only the read and write actions its feature needs.', arnFormat: 'arn:aws:dynamodb:<region>:<account-id>:table/<table-name>' },
  rds_aurora: { teamUsage: 'Connect from an approved private network using the cluster endpoint and credentials from Secrets Manager. Do not embed database passwords in application code.', arnFormat: 'arn:aws:rds:<region>:<account-id>:cluster:<cluster-name>' },
  opensearch: { teamUsage: 'Send signed HTTPS requests to the collection endpoint using the application workload identity and a collection-scoped access policy.', arnFormat: 'arn:aws:aoss:<region>:<account-id>:collection/<collection-id>' },
  lambda: { teamUsage: 'Invoke the function through the AWS SDK or an approved event source. Grant invoke permission only to the calling workload.', arnFormat: 'arn:aws:lambda:<region>:<account-id>:function:<function-name>' },
  ec2: { teamUsage: 'Use the instance through approved private network access, preferably AWS Systems Manager Session Manager. Avoid opening public SSH access.', arnFormat: 'arn:aws:ec2:<region>:<account-id>:instance/<instance-id>' },
  vpc: { teamUsage: 'Place workloads in the provisioned subnets and attach the intended security groups. Coordinate CIDR and routing changes with the platform team.', arnFormat: 'arn:aws:ec2:<region>:<account-id>:vpc/<vpc-id>' },
  kms: { teamUsage: 'Reference the key ARN in supported AWS SDK encryption settings. Grant encrypt/decrypt permissions only to approved workload roles.', arnFormat: 'arn:aws:kms:<region>:<account-id>:key/<key-id>' },
  iam: { teamUsage: 'Attach the generated role to the workload using EKS Pod Identity or the platform’s approved identity method. Do not distribute long-lived access keys.', arnFormat: 'arn:aws:iam::<account-id>:role/<role-name>' },
  secretsmanager: { teamUsage: 'Retrieve the secret at runtime using the AWS SDK and the workload IAM role. Grant access only to the specific secret ARN; never copy secret values into source code or request records.', arnFormat: 'arn:aws:secretsmanager:<region>:<account-id>:secret:<secret-name>-<suffix>' },
};

const navItems = [
  { label: 'Overview', icon: LayoutDashboard },
  { label: 'AI Services', icon: Sparkles },
  { label: 'Compute', icon: Server },
  { label: 'Storage', icon: Database },
  { label: 'Networking', icon: Network },
  { label: 'IAM & Security', icon: LockKeyhole },
  { label: 'Logging & Monitoring', icon: Activity },
  { label: 'Provisioning History', icon: Workflow },
  { label: 'Settings', icon: Settings },
];

const categories: ResourceCategory[] = ['AI & ML', 'Storage & Database', 'Compute', 'Networking', 'Security'];

export default function App() {
  const [activeNav, setActiveNav] = useState('Overview');
  const [selected, setSelected] = useState<string[]>(['s3', 'dynamodb', 'vpc']);
  const [query, setQuery] = useState('');
  const [projectName, setProjectName] = useState('ai-assistant');
  const [environment, setEnvironment] = useState('DEV');
  const [region, setRegion] = useState('ap-south-1');
  const [createIam, setCreateIam] = useState(true);
  const [enableLogs, setEnableLogs] = useState(true);
  const [notice, setNotice] = useState('');
  const [page, setPage] = useState<'register' | 'select' | 'review' | 'status'>('register');
  const [teamName, setTeamName] = useState('');
  const [teamId, setTeamId] = useState('');
  const [previewRequest, setPreviewRequest] = useState<PreviewRequest | null>(null);
  const [configValues, setConfigValues] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedResources = useMemo(() => resources.filter((resource) => selected.includes(resource.id)), [selected]);
  const filteredResources = (category: ResourceCategory) => resources.filter((resource) => resource.category === category && `${resource.name} ${resource.description}`.toLowerCase().includes(query.toLowerCase()));

  function toggleResource(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
    setNotice('');
  }

  async function registerTeam(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedName = teamName.trim();
    if (!normalizedName) return;
    setNotice('');
    try {
      if (API_BASE_URL) {
        const response = await fetch(`${API_BASE_URL}/teams/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ team_name: normalizedName }),
        });
        const body = await response.json();
        if (!response.ok) throw new Error(body.detail ?? `Team registration failed (${response.status})`);
        setTeamId(body.team_id);
        setTeamName(body.team_name);
      } else {
        // Browser-only demo sequence; live API mode allocates IDs in DynamoDB.
        const sequence = Number(window.localStorage.getItem('portal-preview-team-sequence') ?? '0') + 1;
        window.localStorage.setItem('portal-preview-team-sequence', String(sequence));
        setTeamId(`team-${String(sequence).padStart(2, '0')}`);
        setTeamName(normalizedName);
      }
      setPage('select');
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Could not register this team.');
    }
  }

  function handleReview(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectName.trim()) {
      setNotice('Enter a project name to continue.');
      return;
    }
    if (selected.length === 0) {
      setNotice('Select at least one resource to continue.');
      return;
    }
    setNotice('');
    setPage('review');
  }

  function handleSubmitRequest() {
    if (isSubmitting) return;

    const requestSnapshot = {
      projectName: projectName.trim(),
      environment,
      region,
      resourceIds: [...selected],
      createIam,
      enableLogs,
    };

    if (!API_BASE_URL) {
      setPreviewRequest({
      requestId: `req-preview-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: new Date().toISOString(),
        ...requestSnapshot,
        teamId,
        teamName,
        requestStatus: 'PENDING',
        localPreview: true,
      });
      setPage('status');
      return;
    }

    setIsSubmitting(true);
    const resourcesPayload = Object.fromEntries(selectedResources.map((resource) => [
      resource.id,
      {
        enabled: true,
        configuration: Object.fromEntries((resource.fields ?? []).map((field) => [
          field.key,
          configValues[`${resource.id}.${field.key}`] ?? field.value,
        ])),
      },
    ]));

    void fetch(`${API_BASE_URL}/resources/save`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        project_name: requestSnapshot.projectName,
        team_id: teamId,
        environment: requestSnapshot.environment,
        aws_region: requestSnapshot.region,
        resources: resourcesPayload,
        iam_configuration: { create_service_roles: requestSnapshot.createIam },
        logging_configuration: {
          cloudwatch: requestSnapshot.enableLogs,
          cloudtrail: requestSnapshot.enableLogs,
          vpc_flow_logs: requestSnapshot.enableLogs && selected.includes('vpc'),
          bedrock_invocation_logging: requestSnapshot.enableLogs && selected.includes('bedrock'),
        },
      }),
    })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.detail ?? `Save failed (${response.status})`);
        const savedRequest: PreviewRequest = {
          requestId: body.request_id,
          createdAt: body.created_at,
          ...requestSnapshot,
          teamId,
          teamName,
          requestStatus: body.request_status ?? 'PENDING',
          localPreview: false,
          resourceStatuses: body.resources ? Object.fromEntries(Object.entries(body.resources).map(([id, value]) => [id, (value as { status: string }).status])) : undefined,
        };
        setPreviewRequest(savedRequest);
        setPage('status');
        void triggerProvisioning(savedRequest.requestId);
      })
      .catch((error: unknown) => {
        setNotice(error instanceof Error ? error.message : 'Could not save this request.');
      })
      .finally(() => setIsSubmitting(false));
  }

  async function triggerProvisioning(requestId: string) {
    if (!API_BASE_URL) return;
    try {
      const response = await fetch(`${API_BASE_URL}/provision/${requestId}`, { method: 'POST' });
      const body = await response.json();
      if (!response.ok) throw new Error(body.detail ?? `Provisioning queue request failed (${response.status})`);
      setPreviewRequest((current) => current?.requestId === requestId
        ? { ...current, requestStatus: body.request_status ?? 'QUEUED', errorMessage: undefined }
        : current);
    } catch (error) {
      setPreviewRequest((current) => current?.requestId === requestId
        ? { ...current, errorMessage: error instanceof Error ? error.message : 'Could not queue provisioning.' }
        : current);
    }
  }

  useEffect(() => {
    const requestId = previewRequest?.requestId;
    if (page !== 'status' || !requestId || previewRequest.localPreview || !API_BASE_URL) return;

    const pollStatus = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/provision/${requestId}/status`);
        if (!response.ok) throw new Error(`Status request failed (${response.status})`);
        const body = await response.json();
        setPreviewRequest((current) => current?.requestId === requestId
          ? {
              ...current,
              requestStatus: body.request_status ?? current.requestStatus,
              resourceStatuses: body.resources ? Object.fromEntries(Object.entries(body.resources).map(([id, value]) => [id, (value as { status: string }).status])) : current.resourceStatuses,
              terraformOutputs: body.terraform_outputs ?? current.terraformOutputs,
              errorMessage: body.error_details ?? current.errorMessage,
            }
          : current);
      } catch {
        // Keep showing the last known status; a later poll can recover from transient network errors.
      }
    };

    const timer = window.setInterval(() => void pollStatus(), 3000);
    return () => window.clearInterval(timer);
  }, [page, previewRequest?.requestId, previewRequest?.localPreview]);

  function updateConfig(resourceId: string, fieldKey: string, value: string) {
    setConfigValues((current) => ({ ...current, [`${resourceId}.${fieldKey}`]: value }));
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#overview" onClick={() => setActiveNav('Overview')} aria-label="AWS AI Portal home">
          <span className="brand-mark"><Cloud size={19} /></span>
          <span className="brand-copy">AWS <b>AI Portal</b><small>PLATFORM ENGINEERING</small></span>
        </a>
        <div className="workspace-switcher"><span className="workspace-avatar">P</span><span><b>Platform workspace</b><small>Engineering team</small></span><ChevronDown size={15} /></div>
        <p className="nav-caption">WORKSPACE</p>
        <nav aria-label="Main navigation">
          {navItems.map(({ label, icon: Icon }) => (
            <button key={label} className={`nav-link ${activeNav === label ? 'active' : ''}`} onClick={() => setActiveNav(label)} type="button">
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>
              {label === 'Provisioning History' && <span className="nav-count">0</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom"><div className="help-card"><span className="help-icon"><CircleHelp size={17} /></span><div><b>Need a hand?</b><small>Visit the platform docs</small></div><ArrowRight size={15} /></div><div className="profile"><div className="profile-avatar">SK</div><div><b>Shoban Kumar</b><small>Platform engineer</small></div><ChevronDown size={15} /></div></div>
      </aside>

      <main className="main-panel">
        <header className="topbar"><div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><b>{page === 'status' ? 'Provisioning status' : page === 'review' ? 'Review request' : page === 'register' ? 'Team registration' : 'New request'}</b></div><div className="top-actions"><span className="region-label"><span className="status-dot" />{API_BASE_URL ? 'API configured' : 'Local preview mode'}</span><button className="icon-button" type="button" aria-label="Notifications"><Bell size={18} /><i /></button><div className="top-avatar">SK</div></div></header>
        <div className="page-content">
          {page === 'status' && previewRequest ? <StatusPage request={previewRequest} onEdit={() => setPage('select')} /> : page === 'register' ? <div className="review-page"><div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" />TEAM ONBOARDING</div><h1>Register your team</h1><p>Start a team workspace before requesting AWS resources.</p></div></div><form className="review-summary-card" onSubmit={(event) => void registerTeam(event)}><div className="status-section-header"><div><h2>Team details</h2><p>The portal assigns the next team ID automatically.</p></div></div><label className="field"><span>Team name <em>*</em></span><input value={teamName} onChange={(event) => setTeamName(event.target.value)} placeholder="e.g. Search Platform" required /></label><div className="review-submit-bar"><span><LockKeyhole size={14} />Your team receives its own access profile.</span><div className="review-submit-actions">{notice && <span className="review-submit-error" role="alert">{notice}</span>}<button className="submit-button" type="submit">Register team <ArrowRight size={16} /></button></div></div></form>{!API_BASE_URL && <div className="preview-banner"><CircleDot size={17} /><div><b>Frontend preview</b><span>Team IDs are numbered in this browser for the demo. Configure the API to allocate them centrally in DynamoDB.</span></div></div>}</div> : <>
          {page === 'review' ? <ReviewPage projectName={projectName} environment={environment} region={region} selectedResources={selectedResources} configValues={configValues} createIam={createIam} enableLogs={enableLogs} apiConfigured={Boolean(API_BASE_URL)} isSubmitting={isSubmitting} submissionError={notice} onEdit={() => setPage('select')} onSubmit={handleSubmitRequest} /> : <>
          <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line" />SELF-SERVICE CATALOG</div><h1>Provision infrastructure</h1><p>Configure a new cloud environment for your project.</p><p className="team-context"><b>{teamId}</b><span>{teamName}</span><button type="button" onClick={() => setPage('register')}>Change team</button></p></div><div className="step-indicator"><span className="step-active">01</span><span className="step-rule" /><span>02</span><span className="step-name">Configure & review</span></div></div>

          <form onSubmit={handleReview}>
            <section className="form-section project-section">
              <div className="section-heading"><div className="section-number">01</div><div><h2>Project details</h2><p>Set the context for your infrastructure request.</p></div></div>
              <div className="project-fields">
                <label className="field"><span>Project name <em>*</em></span><input value={projectName} onChange={(event) => setProjectName(event.target.value)} placeholder="e.g. customer-ai-platform" required /></label>
                <label className="field"><span>Environment</span><div className="select-wrap"><select value={environment} onChange={(event) => setEnvironment(event.target.value)}><option>DEV</option><option>QA</option><option>UAT</option><option>PROD</option></select><ChevronDown size={15} /></div></label>
                <label className="field"><span>AWS region</span><div className="select-wrap"><select value={region} onChange={(event) => setRegion(event.target.value)}><option value="ap-south-1">Asia Pacific (Mumbai) · ap-south-1</option><option value="us-east-1">US East (N. Virginia) · us-east-1</option><option value="us-west-2">US West (Oregon) · us-west-2</option><option value="eu-west-1">Europe (Ireland) · eu-west-1</option></select><ChevronDown size={15} /></div></label>
              </div>
            </section>

            <section className="form-section resources-section">
              <div className="section-heading resource-heading"><div className="section-number">02</div><div><h2>Select resources</h2><p>Choose one or more services. You can configure each selected service below.</p></div><div className="resource-tools"><label className="resource-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search services" aria-label="Search services" /></label><span className="selected-counter"><b>{selected.length}</b> selected</span></div></div>
              <div className="resource-groups">
                {categories.map((category) => {
                  const matches = filteredResources(category);
                  if (!matches.length) return null;
                  return <div className="resource-group" key={category}><div className="group-title"><span>{category}</span><span>{matches.length.toString().padStart(2, '0')}</span></div><div className="resource-grid">{matches.map((resource) => {
                    const Icon = resource.icon;
                    const isSelected = selected.includes(resource.id);
                    return <button type="button" className={`resource-card ${isSelected ? 'selected' : ''}`} key={resource.id} onClick={() => toggleResource(resource.id)} aria-pressed={isSelected}>
                      <span className={`resource-icon icon-${resource.category.toLowerCase().replace(/ /g, '-').replace('&', 'and')}`}><Icon size={19} strokeWidth={1.8} /></span><span className="resource-check">{isSelected && <Check size={12} strokeWidth={3} />}</span>
                      <span className="resource-name">{resource.name}</span><span className="resource-description">{resource.description}</span><span className="resource-card-foot"><span>Configure</span><ArrowRight size={14} /></span>
                    </button>;
                  })}</div></div>;
                })}
              </div>
            </section>

            {selectedResources.length > 0 && <section className="form-section config-section"><div className="section-heading"><div className="section-number">03</div><div><h2>Resource configuration</h2><p>Review the initial configuration for your selected resources.</p></div></div><div className="config-list">{selectedResources.map((resource) => { const Icon = resource.icon; return <details className="config-item" key={resource.id}><summary><span className="config-service-icon"><Icon size={17} /></span><span className="config-service-name">{resource.name}</span><span className="config-env-tag">{environment}</span><ChevronDown className="config-chevron" size={16} /></summary><div className="config-fields">{resource.fields?.map((field) => { const value = configValues[`${resource.id}.${field.key}`] ?? field.value; return <label className="field" key={field.key}><span>{field.label}</span>{field.type === 'select' ? <div className="select-wrap"><select value={value} onChange={(event) => updateConfig(resource.id, field.key, event.target.value)}>{(field.options ?? [field.value]).map((option) => <option key={option}>{option}</option>)}</select><ChevronDown size={15} /></div> : <input value={value} onChange={(event) => updateConfig(resource.id, field.key, event.target.value)} placeholder={`Enter ${field.label.toLowerCase()}`} />}</label>; })}{resource.sensitiveNote && <p className="sensitive-note"><LockKeyhole size={14} />{resource.sensitiveNote}</p>}<p className="field-hint"><LockKeyhole size={13} />Secure defaults will be applied where available.</p></div></details>; })}</div></section>}

            <section className="form-section safeguards-section"><div className="section-heading"><div className="section-number">04</div><div><h2>Security & observability</h2><p>Configure platform defaults for this request.</p></div></div><div className="toggle-grid"><label className="toggle-row"><span className="toggle-icon purple"><ShieldCheck size={17} /></span><span className="toggle-copy"><b>Create service IAM roles</b><small>Generate scoped roles for selected services.</small></span><input type="checkbox" checked={createIam} onChange={(event) => setCreateIam(event.target.checked)} /><span className="toggle-ui" /></label><label className="toggle-row"><span className="toggle-icon blue"><Activity size={17} /></span><span className="toggle-copy"><b>Enable logging & monitoring</b><small>Configure CloudWatch logs and metrics.</small></span><input type="checkbox" checked={enableLogs} onChange={(event) => setEnableLogs(event.target.checked)} /><span className="toggle-ui" /></label></div></section>

            <div className="submit-bar"><div className="submit-note"><LockKeyhole size={15} /><span>Requests are reviewed before provisioning.</span></div><div className="submit-actions">{notice && <span className="submit-notice" role="status">{notice}</span>}<button className="draft-button" type="button" onClick={() => setNotice('Drafts are not saved yet. Backend integration will be added in a later step.')}>Save draft</button><button className="submit-button" type="submit">Review request <ArrowRight size={16} /></button></div></div>
          </form>
          </>}
          </>}
          <footer className="page-footer"><span><span className="footer-dot" />Platform status: operational</span><span>Infrastructure Portal <b>v0.1.0</b></span></footer>
        </div>
      </main>
    </div>
  );
}

function ReviewPage({
  projectName,
  environment,
  region,
  selectedResources,
  configValues,
  createIam,
  enableLogs,
  apiConfigured,
  isSubmitting,
  submissionError,
  onEdit,
  onSubmit,
}: {
  projectName: string;
  environment: string;
  region: string;
  selectedResources: Resource[];
  configValues: Record<string, string>;
  createIam: boolean;
  enableLogs: boolean;
  apiConfigured: boolean;
  isSubmitting: boolean;
  submissionError: string;
  onEdit: () => void;
  onSubmit: () => void;
}) {
  return <div className="review-page">
    <div className="status-page-heading"><div><div className="eyebrow"><span className="eyebrow-line" />FINAL CHECK</div><h1>Review your request</h1><p>Confirm the project and selected resources before submitting.</p></div><button className="back-button" type="button" onClick={onEdit}><ArrowLeft size={15} /> Edit request</button></div>
    <div className="preview-banner"><CircleDot size={17} /><div><b>{apiConfigured ? 'API submission is configured' : 'Local preview mode'}</b><span>{apiConfigured ? 'Submit saves the request through FastAPI, then asks the provisioning API to queue it.' : 'To save this request in DynamoDB, configure VITE_API_BASE_URL for the FastAPI service.'}</span></div></div>
    <section className="review-summary-card"><div className="status-section-header"><div><h2>Project details</h2><p>Target environment for this request</p></div></div><div className="review-meta"><div><span>Project</span><b>{projectName}</b></div><div><span>Environment</span><b>{environment}</b></div><div><span>AWS region</span><b>{region}</b></div></div></section>
    <section className="review-summary-card"><div className="status-section-header"><div><h2>Selected resources</h2><p>{selectedResources.length} resources selected</p></div></div><div className="review-resource-list">{selectedResources.map((resource) => { const Icon = resource.icon; return <article className="review-resource" key={resource.id}><span className="status-resource-icon"><Icon size={17} /></span><div><b>{resource.name}</b><span>{resource.description}</span>{resource.fields && <div className="review-config-values">{resource.fields.map((field) => <span key={field.key}><i>{field.label}</i>{(configValues[`${resource.id}.${field.key}`] ?? field.value) || 'Generated during provisioning'}</span>)}</div>}{resource.sensitiveNote && <small className="review-security-note"><LockKeyhole size={12} />Password values are generated and managed by Secrets Manager.</small>}</div></article>; })}</div></section>
    <section className="review-summary-card review-security-card"><div className="status-section-header"><div><h2>Security & observability</h2><p>Request-wide options</p></div></div><div className="review-settings"><span><ShieldCheck size={15} />Service IAM roles <b>{createIam ? 'Enabled' : 'Disabled'}</b></span><span><Activity size={15} />Logging & monitoring <b>{enableLogs ? 'Enabled' : 'Disabled'}</b></span></div></section>
    <div className="review-submit-bar"><span><LockKeyhole size={14} />{apiConfigured ? 'Request saves first; provisioning is queued after save succeeds.' : 'No AWS resources are created by this local preview.'}</span><div className="review-submit-actions">{submissionError && <span className="review-submit-error" role="alert">{submissionError}</span>}<button className="submit-button" type="button" onClick={onSubmit} disabled={isSubmitting}>{isSubmitting ? 'Saving request…' : 'Submit request'} {!isSubmitting && <ArrowRight size={16} />}</button></div></div>
  </div>;
}

function StatusPage({ request, onEdit }: { request: PreviewRequest; onEdit: () => void }) {
  const requestedResources = resources.filter((resource) => request.resourceIds.includes(resource.id));
  const created = new Date(request.createdAt);
  const provisioned = ['SUCCEEDED', 'ACTIVE', 'COMPLETED'].includes(request.requestStatus.toUpperCase());

  return <div className="status-page">
    <div className="status-page-heading"><div><div className="eyebrow"><span className="eyebrow-line" />REQUEST OVERVIEW</div><h1>Provisioning status</h1><p>Review the request details and track each selected resource.</p></div><button className="back-button" type="button" onClick={onEdit}><ArrowLeft size={15} /> Edit request</button></div>
    {request.localPreview && <div className="preview-banner"><CircleDot size={17} /><div><b>Frontend preview only</b><span>This request is held in browser memory. It has not been sent to FastAPI, saved in DynamoDB, or queued for Terraform.</span></div></div>}
    {request.errorMessage && !request.localPreview && <div className="request-error-banner" role="alert">{request.errorMessage}</div>}
    <section className="status-overview-card"><div className="status-main"><span className="status-large-icon"><Workflow size={21} /></span><div><div className="status-title-row"><h2>{request.teamId ? `${request.teamId} · ${request.teamName}` : request.projectName}</h2><span className={`pending-pill status-${request.requestStatus.toLowerCase()}`}><span />{request.requestStatus}{request.localPreview ? ' · PREVIEW' : ''}</span></div><p>{request.localPreview ? 'Local request preview; no infrastructure workflow was started.' : 'Saved request status is refreshing every three seconds.'}</p></div></div><div className="status-progress"><div className="progress-track"><span /></div><div className="progress-labels"><span className="progress-current">Request prepared</span><span>Provisioning</span><span>Complete</span></div></div><div className="request-meta"><div><span>Request reference</span><b>{request.requestId}</b></div><div><span>Project</span><b>{request.projectName}</b></div><div><span>AWS region</span><b>{request.region}</b></div><div><span>Created</span><b>{created.toLocaleString()}</b></div></div></section>
    <section className="status-resources-section"><div className="status-section-header"><div><h2>{provisioned ? 'Provisioned resource details' : 'Selected resources'}</h2><p>{provisioned ? 'ARNs, connection information, and usage guidance returned by Terraform.' : 'Track each selected resource while Terraform provisions it.'}</p></div><span className="selected-counter"><b>{requestedResources.length}</b> total</span></div><div className="status-resource-list">{requestedResources.map((resource) => { const Icon = resource.icon; const guide = resourceGuides[resource.id]; const resourceStatus = request.resourceStatuses?.[resource.id] ?? 'PENDING'; const matchingOutputs = findResourceOutputs(request.terraformOutputs, resource.id); const arnEntry = matchingOutputs.find(([key]) => key.toLowerCase().includes('arn')); const connectionEntries = matchingOutputs.filter(([key]) => /endpoint|host|port|url|bucket|table|function_name|cluster_name/i.test(key) && key !== arnEntry?.[0]); return <details className="status-resource-item" key={resource.id}><summary className="status-resource-row"><span className="status-resource-icon"><Icon size={17} /></span><span className="status-resource-info"><b>{resource.name}</b></span><span className={`resource-pending resource-status-${resourceStatus.toLowerCase()}`}><span />{resourceStatus}</span><ChevronDown className="status-resource-chevron" size={15} /></summary><div className="status-resource-details"><div className="resource-arn-block"><span>RESOURCE ARN</span><code>{arnEntry ? String(arnEntry[1]) : provisioned ? 'Terraform did not return an ARN output for this resource.' : 'Available after provisioning completes'}</code>{!arnEntry && <code className="arn-format">Expected format: {guide.arnFormat}</code>}</div>{connectionEntries.length > 0 && <div className="resource-usage-block"><span>CONNECTION DETAILS</span>{connectionEntries.map(([key, value]) => <p className="output-detail" key={key}><b>{key.replaceAll('_', ' ')}:</b> <code>{String(value)}</code></p>)}</div>}<div className="resource-usage-block"><span>HOW YOUR TEAM CAN USE IT</span><p>{guide.teamUsage}</p></div></div></details>; })}</div></section>
    <section className="status-settings-grid"><article><span className="settings-card-icon purple"><ShieldCheck size={17} /></span><div><b>Service IAM roles</b><span>{request.createIam ? 'Enabled for this request' : 'Not requested'}</span></div><span className={`setting-state ${request.createIam ? 'enabled' : ''}`}>{request.createIam ? 'ON' : 'OFF'}</span></article><article><span className="settings-card-icon blue"><Activity size={17} /></span><div><b>Logging & monitoring</b><span>{request.enableLogs ? 'Enabled for this request' : 'Not requested'}</span></div><span className={`setting-state ${request.enableLogs ? 'enabled' : ''}`}>{request.enableLogs ? 'ON' : 'OFF'}</span></article></section>
    {provisioned && request.teamId && <section className="status-resources-section cli-guide"><div className="status-section-header"><div><h2>Team CLI access: {request.teamId}</h2><p>Use the team profile to sign in and verify the assigned AWS identity.</p></div></div><pre><code>{`aws configure sso --profile ${request.teamId}\naws sso login --profile ${request.teamId}\naws sts get-caller-identity --profile ${request.teamId}`}</code></pre><p className="cli-note">The admin must assign this team’s permission set first. Resource access then comes from that scoped role. Do not share permanent access keys.</p></section>}
  </div>;
}

function findResourceOutputs(outputs: Record<string, unknown> | undefined, resourceId: string): [string, unknown][] {
  if (!outputs) return [];
  const flattened: [string, unknown][] = [];
  const visit = (value: unknown, path: string) => {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const record = value as Record<string, unknown>;
      if (Object.prototype.hasOwnProperty.call(record, 'value') && Object.keys(record).every((key) => ['value', 'type', 'sensitive'].includes(key))) {
        if (record.sensitive === true) return;
        visit(record.value, path);
      } else {
        Object.entries(record).forEach(([key, child]) => visit(child, path ? `${path}.${key}` : key));
      }
    } else if (value !== undefined && value !== null && value !== '') {
      flattened.push([path, value]);
    }
  };
  visit(outputs, '');
  const id = resourceId.toLowerCase();
  const aliases: Record<string, string[]> = { s3: ['bucket'], dynamodb: ['table'], rds_aurora: ['aurora', 'rds'], opensearch: ['opensearch', 'collection'], sagemaker: ['sagemaker', 'endpoint'], lambda: ['lambda', 'function'], ec2: ['ec2', 'instance'], vpc: ['vpc'], kms: ['kms', 'key'], secretsmanager: ['secret'], bedrock: ['bedrock'] };
  const tokens = [id, ...(aliases[id] ?? [])];
  return flattened.filter(([key]) => tokens.some((token) => key.toLowerCase().includes(token)));
}
