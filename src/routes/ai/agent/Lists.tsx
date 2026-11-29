import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Download, FileText, LoaderCircle, Monitor, Search, Trash2, UserPlus } from "lucide-react";
import { Button, Input, Modal } from "../../../ui";
import { isRunning, useAgent } from "../../../lib/ai/agent";
import { Markdown } from "../../../lib/ai/markdown";
import { relTime } from "../pages/Shell";
import { AgentPage } from "./parts";

/** Library: every saved session (header library button, p5). */
export function LibraryPage() {
  const nav = useNavigate();
  const all = useAgent((s) => s.sessions);
  const sessions = all.filter((x) => !x.incognito);
  const [q, setQ] = useState("");
  const shown = sessions.filter((s) => s.title.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <AgentPage title="Library">
      <label className="a-search">
        <Search size={22} strokeWidth={1.8} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sessions…" aria-label="Search sessions" />
      </label>
      {shown.length === 0 ? (
        <p className="a-empty">{sessions.length ? "No sessions match." : "Sessions you start show up here. Incognito sessions never do."}</p>
      ) : (
        <ul className="a-sess-list">
          {shown.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={() => nav(`/ai/agent/s/${s.id}`)}>
                {isRunning(s) ? <LoaderCircle size={18} className="a-spin" /> : s.kind === "ask" ? <Search size={18} /> : <Monitor size={18} />}
                <span className="grow truncate">{s.title}</span>
                <span className="a-faint">{relTime(s.createdAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </AgentPage>
  );
}

/** Artifacts: files that Do sessions produced (account panel, p8). */
export function ArtifactsPage() {
  const nav = useNavigate();
  const artifacts = useAgent((s) => s.artifacts);
  const [open, setOpen] = useState<string | null>(null);
  const a = artifacts.find((x) => x.id === open);
  return (
    <AgentPage title="Artifacts" sub="Files Grace made in your sessions">
      {artifacts.length === 0 ? (
        <p className="a-empty">No artifacts yet. Start a Do session and Grace saves its results here.</p>
      ) : (
        <ul className="a-sess-list">
          {artifacts.map((x) => (
            <li key={x.id}>
              <button type="button" onClick={() => setOpen(x.id)}>
                <FileText size={18} />
                <span className="grow truncate">{x.name}</span>
                <span className="a-faint">{relTime(x.createdAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Modal
        open={!!a}
        onClose={() => setOpen(null)}
        title={a?.name ?? ""}
        footer={
          a && (
            <>
              <Button variant="ghost" onClick={() => (setOpen(null), nav(`/ai/agent/s/${a.sessionId}`))}>
                Open session
              </Button>
              <Button
                onClick={() => {
                  const url = URL.createObjectURL(new Blob([a.body], { type: "text/markdown" }));
                  const link = document.createElement("a");
                  link.href = url;
                  link.download = "summary.md";
                  link.click();
                  URL.revokeObjectURL(url);
                }}
              >
                <Download size={18} /> Download
              </Button>
            </>
          )
        }
      >
        {a && <Markdown text={a.body} />}
      </Modal>
    </AgentPage>
  );
}

/** Teammates: persistent agents (account panel, p8 "Create new teammate"). */
export function TeammatesPage() {
  const [params, setParams] = useSearchParams();
  const teammates = useAgent((s) => s.teammates);
  const { addTeammate, removeTeammate } = useAgent.getState();
  const creating = params.get("new") === "1";
  const [form, setForm] = useState({ name: "", role: "", instructions: "" });
  const close = () => setParams({}, { replace: true });
  return (
    <AgentPage
      title="Teammates"
      sub="Teammates are persistent agents that work for you"
      right={
        <Button size="sm" onClick={() => setParams({ new: "1" })}>
          <UserPlus size={18} /> New
        </Button>
      }
    >
      {teammates.length === 0 ? (
        <p className="a-empty">No teammates yet. Create one to hand off work that repeats, like a weekly report.</p>
      ) : (
        <ul className="a-sess-list">
          {teammates.map((t) => (
            <li key={t.id}>
              <div className="a-tm-row">
                <span className="a-tm-av">{t.name.slice(0, 1).toUpperCase()}</span>
                <span className="grow">
                  <strong>{t.name}</strong>
                  <span className="a-faint">{t.role}</span>
                </span>
                <button type="button" className="a-cbtn" aria-label={`Remove ${t.name}`} onClick={() => removeTeammate(t.id)}>
                  <Trash2 size={15} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Modal
        open={creating}
        onClose={close}
        title="Create new teammate"
        footer={
          <>
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button
              disabled={!form.name.trim()}
              onClick={() => {
                addTeammate({ name: form.name.trim(), role: form.role.trim() || "Generalist", instructions: form.instructions.trim() });
                setForm({ name: "", role: "", instructions: "" });
                close();
              }}
            >
              Create
            </Button>
          </>
        }
      >
        <div className="a-form">
          <Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Atlas" autoFocus />
          <Input label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="Release manager" />
          <label className="a-field">
            <span>Instructions</span>
            <textarea rows={4} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} placeholder="Every Friday, draft the changelog from merged PRs." />
          </label>
        </div>
      </Modal>
    </AgentPage>
  );
}
