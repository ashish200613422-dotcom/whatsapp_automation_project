"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Copy, UserMinus, Users } from "lucide-react";
import { apiRequest } from "../../../lib/api";

type Member = { _id: string; name: string; email: string; workspaceRole: string; memberStatus: string; availability: string };
type AuditEvent = { _id: string; action: string; source: string; createdAt: string; actor?: { name: string; email: string } | null };
type RoutingGroup = { _id?: string; name: string; memberIds: string[] };
type WorkDay = { day: number; enabled: boolean; start: string; end: string };
type WorkingHours = { enabled: boolean; timeZone: string; schedule: WorkDay[] };
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DEFAULT_SCHEDULE: WorkDay[] = WEEKDAYS.map((_, day) => ({ day, enabled: day > 0 && day < 6, start: "09:00", end: "17:00" }));

export function TeamManagement({ notify }: { notify: (message: string) => void }) {
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("agent");
  const [inviteUrl, setInviteUrl] = useState("");
  const [isOwner, setIsOwner] = useState(false);
  const [canManageTeam, setCanManageTeam] = useState(false);
  const [canManageRouting, setCanManageRouting] = useState(false);
  const [routingMode, setRoutingMode] = useState("manual");
  const [maxOpenConversations, setMaxOpenConversations] = useState(0);
  const [groups, setGroups] = useState<RoutingGroup[]>([]);
  const [routingGroupId, setRoutingGroupId] = useState("");
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupMembers, setNewGroupMembers] = useState<string[]>([]);
  const [workingHours, setWorkingHours] = useState<WorkingHours>({ enabled: false, timeZone: "UTC", schedule: DEFAULT_SCHEDULE });
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    Promise.all([apiRequest("/api/team/members"), apiRequest("/api/auth/me"), apiRequest("/api/team/routing")]).then(([team, profile, routing]) => {
      if (!mounted) return;
      setMembers(team.members || []);
      setIsOwner(profile.user?.workspaceRole === "owner");
      setCanManageTeam(["owner", "admin"].includes(profile.user?.workspaceRole));
      setCanManageRouting(["owner", "admin"].includes(profile.user?.workspaceRole));
      setRoutingMode(routing.routing?.routingMode || "manual");
      setMaxOpenConversations(Number(routing.routing?.maxOpenConversations || 0));
      setGroups(routing.routing?.groups || []);
      setRoutingGroupId(routing.routing?.routingGroupId || "");
      setWorkingHours(routing.routing?.workingHours || { enabled: false, timeZone: "UTC", schedule: DEFAULT_SCHEDULE });
      if (["owner", "admin"].includes(profile.user?.workspaceRole)) {
        void apiRequest("/api/team/audit?limit=10").then((audit) => { if (mounted) setAuditEvents(audit.events || []); }).catch(() => {});
      }
    }).catch((err) => { if (mounted) setError(err instanceof Error ? err.message : "Unable to load team members."); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  async function reload() {
    const result = await apiRequest("/api/team/members");
    setMembers(result.members || []);
  }

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true); setError("");
    try {
      const result = await apiRequest("/api/team/invitations", { method: "POST", body: JSON.stringify({ email, role }) });
      setInviteUrl(result.invitation.inviteUrl);
      setEmail("");
      notify("Invitation link created. Share it with the teammate to finish joining.");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to invite teammate."); }
    finally { setSaving(false); }
  }

  async function update(memberId: string, patch: { role?: string; availability?: string }) {
    try {
      await apiRequest(`/api/team/members/${encodeURIComponent(memberId)}`, { method: "PATCH", body: JSON.stringify(patch) });
      await reload();
      if (canManageRouting) { const audit = await apiRequest("/api/team/audit?limit=10"); setAuditEvents(audit.events || []); }
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to update member."); }
  }

  async function updateRouting(patch: Record<string, unknown>) {
    try {
      const result = await apiRequest("/api/team/routing", { method: "PATCH", body: JSON.stringify(patch) });
      const config = result.routing;
      setRoutingMode(config.routingMode);
      setMaxOpenConversations(Number(config.maxOpenConversations || 0));
      setGroups(config.groups || []);
      setRoutingGroupId(config.routingGroupId || "");
      setWorkingHours(config.workingHours || { enabled: false, timeZone: "UTC", schedule: DEFAULT_SCHEDULE });
      const audit = await apiRequest("/api/team/audit?limit=10");
      setAuditEvents(audit.events || []);
      notify("Conversation routing updated.");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to update routing."); }
  }

  function addGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = newGroupName.trim();
    if (!name) return;
    setGroups((current) => [...current, { name, memberIds: newGroupMembers }]);
    setNewGroupName("");
    setNewGroupMembers([]);
  }

  function updateGroup(index: number, patch: Partial<RoutingGroup>) {
    setGroups((current) => current.map((group, itemIndex) => itemIndex === index ? { ...group, ...patch } : group));
  }

  async function remove(member: Member) {
    if (!window.confirm(`Remove ${member.name} from this workspace?`)) return;
    try {
      await apiRequest(`/api/team/members/${encodeURIComponent(member._id)}`, { method: "DELETE" });
      await reload();
      if (canManageRouting) { const audit = await apiRequest("/api/team/audit?limit=10"); setAuditEvents(audit.events || []); }
      notify("Member access revoked.");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to remove member."); }
  }

  return <section className="panel team-management"><header><div><h2><Users size={18} />Workspace team</h2><p>Invite teammates, set access roles, and update availability.</p></div></header>
    <div className="team-routing-setting"><label htmlFor="team-routing-mode">New conversation assignment</label><select id="team-routing-mode" value={routingMode} disabled={!canManageRouting} onChange={(event) => void updateRouting({ routingMode: event.target.value })}><option value="manual">Manual assignment</option><option value="available_round_robin">Round robin among available agents and managers</option><option value="available_least_open">Least open conversations among available agents</option></select><p className="plan-muted">Only active members marked available are included. Existing conversations are not reassigned.</p>
      <label htmlFor="team-routing-capacity">Automatic routing limit per agent (0 = unlimited)</label><div className="flex gap-2"><input id="team-routing-capacity" type="number" min="0" max="10000" value={maxOpenConversations} disabled={!canManageRouting} onChange={(event) => setMaxOpenConversations(Number(event.target.value))} /><button type="button" className="button button-secondary" disabled={!canManageRouting} onClick={() => void updateRouting({ maxOpenConversations })}>Save limit</button></div><p className="plan-muted">Automatic assignment skips agents at the limit; new conversations stay unassigned when no eligible agent is available. Manual assignments remain available.</p>
      <label htmlFor="team-routing-group">Limit routing to group</label><select id="team-routing-group" value={routingGroupId} disabled={!canManageRouting} onChange={(event) => void updateRouting({ routingGroupId: event.target.value })}><option value="">All eligible agents and managers</option>{groups.filter((group) => group._id).map((group) => <option key={group._id} value={group._id}>{group.name}</option>)}</select>
    </div>
    <section className="team-routing-setting"><h3>Routing groups</h3><p className="plan-muted">Groups define which agents and managers can receive round-robin assignments.</p>
      {groups.map((group, index) => <div className="team-group-row" key={group._id || group.name}><input aria-label="Group name" value={group.name} disabled={!canManageRouting} onChange={(event) => updateGroup(index, { name: event.target.value })} /><select aria-label={`Members in ${group.name}`} multiple size={4} value={group.memberIds} disabled={!canManageRouting} onChange={(event) => updateGroup(index, { memberIds: Array.from(event.target.selectedOptions, (option) => option.value) })}>{members.filter((member) => member.memberStatus === "active" && ["agent", "manager"].includes(member.workspaceRole)).map((member) => <option key={member._id} value={member._id}>{member.name}</option>)}</select><button type="button" className="icon-button" aria-label={`Remove ${group.name}`} disabled={!canManageRouting} onClick={() => setGroups((current) => current.filter((_, itemIndex) => itemIndex !== index))}><UserMinus size={15} /></button></div>)}
      <form className="team-invite-form" onSubmit={addGroup}><label>Group name<input value={newGroupName} disabled={!canManageRouting} onChange={(event) => setNewGroupName(event.target.value)} maxLength={80} required /></label><label>Group members<select multiple size={4} value={newGroupMembers} disabled={!canManageRouting} onChange={(event) => setNewGroupMembers(Array.from(event.target.selectedOptions, (option) => option.value))}>{members.filter((member) => member.memberStatus === "active" && ["agent", "manager"].includes(member.workspaceRole)).map((member) => <option key={member._id} value={member._id}>{member.name}</option>)}</select></label><button type="submit" className="button button-secondary" disabled={!canManageRouting}>Add group</button></form>
      {canManageRouting && <button type="button" className="button button-primary" onClick={() => void updateRouting({ groups })}>Save groups</button>}
    </section>
    <section className="team-routing-setting"><h3>Working hours</h3><label className="team-hours-toggle"><input type="checkbox" checked={workingHours.enabled} disabled={!canManageRouting} onChange={(event) => setWorkingHours((current) => ({ ...current, enabled: event.target.checked }))} />Apply working hours to automatic assignment</label><label>Time zone<input value={workingHours.timeZone} disabled={!canManageRouting || !workingHours.enabled} onChange={(event) => setWorkingHours((current) => ({ ...current, timeZone: event.target.value }))} placeholder="America/New_York" /></label><p className="plan-muted">Use an IANA time zone such as Asia/Kolkata. Outside the enabled windows, new conversations stay unassigned.</p>
      <div className="team-hours-grid">{workingHours.schedule.map((day) => <div key={day.day}><label><input type="checkbox" checked={day.enabled} disabled={!canManageRouting || !workingHours.enabled} onChange={(event) => setWorkingHours((current) => ({ ...current, schedule: current.schedule.map((item) => item.day === day.day ? { ...item, enabled: event.target.checked } : item) }))} />{WEEKDAYS[day.day]}</label><input aria-label={`${WEEKDAYS[day.day]} start`} type="time" value={day.start} disabled={!canManageRouting || !workingHours.enabled || !day.enabled} onChange={(event) => setWorkingHours((current) => ({ ...current, schedule: current.schedule.map((item) => item.day === day.day ? { ...item, start: event.target.value } : item) }))} /><input aria-label={`${WEEKDAYS[day.day]} end`} type="time" value={day.end} disabled={!canManageRouting || !workingHours.enabled || !day.enabled} onChange={(event) => setWorkingHours((current) => ({ ...current, schedule: current.schedule.map((item) => item.day === day.day ? { ...item, end: event.target.value } : item) }))} /></div>)}</div>
      {canManageRouting && <button type="button" className="button button-primary" onClick={() => void updateRouting({ workingHours })}>Save working hours</button>}
    </section>
    {error && <div className="notice" role="alert">{error}</div>}
    {loading ? <p>Loading team…</p> : <div className="table-scroll"><table><thead><tr><th>MEMBER</th><th>ROLE</th><th>AVAILABILITY</th><th>STATUS</th><th /></tr></thead><tbody>{members.map((member) => <tr key={member._id}><td><b>{member.name}</b><small>{member.email}</small></td><td>{member.workspaceRole === "owner" ? "Owner" : <select value={member.workspaceRole} onChange={(event) => void update(member._id, { role: event.target.value })} disabled={!canManageTeam || member.memberStatus !== "active" || (member.workspaceRole === "admin" && !isOwner)}><option value="admin" disabled={!isOwner}>Admin</option><option value="manager">Manager</option><option value="agent">Agent</option><option value="analyst">Analyst</option></select>}</td><td>{member.workspaceRole === "owner" ? "Available" : <select value={member.availability} onChange={(event) => void update(member._id, { availability: event.target.value })} disabled={!canManageTeam || member.memberStatus !== "active" || (member.workspaceRole === "admin" && !isOwner)}><option value="available">Available</option><option value="away">Away</option><option value="offline">Offline</option></select>}</td><td>{member.memberStatus}</td><td>{canManageTeam && member.workspaceRole !== "owner" && member.memberStatus === "active" && <button className="icon-button" aria-label={`Remove ${member.name}`} disabled={member.workspaceRole === "admin" && !isOwner} onClick={() => void remove(member)}><UserMinus size={15} /></button>}</td></tr>)}</tbody></table></div>}
    {canManageTeam && <form className="team-invite-form" onSubmit={invite}><label>Email address<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} /></label><label>Role<select value={role} onChange={(event) => setRole(event.target.value)}><option value="manager">Manager</option><option value="agent">Agent</option><option value="analyst">Analyst</option>{isOwner && <option value="admin">Admin</option>}</select></label><button className="button button-primary" disabled={saving}>{saving ? "Creating…" : "Create invitation"}</button></form>}
    {inviteUrl && <div className="team-invite-link"><span>{inviteUrl}</span><button type="button" className="button button-secondary" onClick={() => void navigator.clipboard.writeText(inviteUrl).then(() => notify("Invite link copied.")).catch(() => notify("Copy the invitation URL from the field."))}><Copy size={14} />Copy link</button></div>}
    {canManageRouting && <div className="team-audit"><h3>Recent workspace changes</h3>{auditEvents.length ? auditEvents.map((event) => <article key={event._id}><b>{event.action.replaceAll(".", " ").replaceAll("_", " ")}</b><small>{event.actor?.name || (event.source === "automatic" ? "Automatic routing" : "System")} · {new Date(event.createdAt).toLocaleString()}</small></article>) : <small>No audit events yet.</small>}</div>}
    <p className="plan-muted">Invitation links expire after 7 days. Copy and share the link yourself; this workspace is not configured to send email.</p>
  </section>;
}
