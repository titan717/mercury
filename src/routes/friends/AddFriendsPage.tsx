import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowRight, AtSign, Check, Search, SearchX, UserPlus, X } from "lucide-react";
import type { User } from "@shared";
import { useUserSearch } from "../../lib/useUserSearch";
import { useSession } from "../../stores/session";
import { useFriends } from "../../stores/friends";
import { toast } from "../../stores/toast";
import { Avatar, Button, Spinner } from "../../ui";
import { PageHeader } from "../PageHeader";
import "./friends.css";

const ICON = { size: 18, strokeWidth: 1.75 } as const;

/**
 * Add friends (/friends/add). Search finds friends by name and anyone by
 * @username; results split into a "People" card with Add buttons and the
 * friends list filtered by the query.
 */
export function AddFriendsPage() {
  const [q, setQ] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const me = useSession((s) => s.user);
  const friends = useFriends((s) => s.friends);
  const loaded = useFriends((s) => s.loaded);
  const { results, loading } = useUserSearch(q);

  useEffect(() => {
    void useFriends.getState().load();
  }, []);

  const needle = q.trim().toLowerCase().replace(/^@/, "");
  const friendIds = useMemo(() => new Set(friends.map((f) => f.id)), [friends]);
  const people = results.filter((u) => u.id !== me?.id && !friendIds.has(u.id)).slice(0, 20);
  const matches = useMemo(() => {
    if (!needle) return friends;
    return friends.filter((f) => f.display_name.toLowerCase().includes(needle) || f.username.toLowerCase().includes(needle));
  }, [friends, needle]);

  const add = async (u: User) => {
    setBusyId(u.id);
    try {
      await useFriends.getState().add(u);
      toast.success(`Added ${u.display_name}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn’t add that friend");
    } finally {
      setBusyId(null);
    }
  };

  const addByUsername = () => {
    setQ((v) => (v.startsWith("@") ? v : `@${v}`));
    input.current?.focus();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    input.current?.blur();
  };

  return (
    <div className="page fr-page">
      <PageHeader title="Friends" subtitle="Find, add, and message people" back="/profile" />

      <div className="fr-body">
        <form className="fr-search" role="search" onSubmit={submit}>
          <Search className="fr-search-glass" {...ICON} aria-hidden />
          <input
            ref={input}
            className="fr-search-input"
            placeholder="Search people"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Search friends by name, or anyone by username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="search"
          />
          {q && (
            <button type="button" className="fr-search-clear" aria-label="Clear search" onClick={() => (setQ(""), input.current?.focus())}>
              <X size={20} strokeWidth={1.75} aria-hidden />
            </button>
          )}
          <button type="submit" className="fr-search-go" aria-label="Search">
            <ArrowRight size={20} strokeWidth={2} aria-hidden />
          </button>
        </form>

        <p className="fr-hint">
          <AtSign size={16} strokeWidth={1.75} aria-hidden />
          Search friends by name, or anyone by username.
        </p>

        <button type="button" className="fr-chip" onClick={addByUsername}>
          <UserPlus size={18} strokeWidth={2} className="fr-chip-icon" aria-hidden />
          Add by username
        </button>

        {q.trim() !== "" && (
          <section className="fr-card" aria-label="People">
            <h2 className="fr-card-title">People</h2>
            {loading && !people.length ? (
              <div className="fr-people-loading" role="status">
                <Spinner size={18} />
              </div>
            ) : people.length ? (
              <ul className="fr-people" role="list">
                {people.map((u) => {
                  const added = friendIds.has(u.id);
                  return (
                    <li key={u.id} className="fr-person">
                      <Avatar name={u.display_name} src={u.avatar_url} seed={u.id} size={44} />
                      <span className="fr-person-meta">
                        <span className="fr-person-name">{u.display_name}</span>
                        <span className="fr-person-handle">@{u.username}</span>
                      </span>
                      {added ? (
                        <span className="fr-added" aria-label="Already friends">
                          <Check size={15} strokeWidth={2.25} aria-hidden /> Added
                        </span>
                      ) : (
                        <Button size="sm" loading={busyId === u.id} disabled={busyId === u.id} onClick={() => void add(u)}>
                          Add
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="fr-people-empty">No one found with that name or username.</p>
            )}
          </section>
        )}

        <section className="fr-friends" aria-label="Friends">
          <h2 className="fr-friends-title">
            Friends
            <span className="count-badge fr-count" aria-label={`${friends.length} friends`}>
              {friends.length}
            </span>
          </h2>

          {matches.length ? (
            <ul className="fr-people fr-friends-list" role="list">
              {matches.map((f) => (
                <li key={f.id} className="fr-person">
                  <Avatar name={f.display_name} src={f.avatar_url} seed={f.id} size={44} />
                  <span className="fr-person-meta">
                    <span className="fr-person-name">{f.display_name}</span>
                    <span className="fr-person-handle">@{f.username}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            loaded && (
              <div className="fr-empty">
                <span className="fr-empty-icon" aria-hidden>
                  <SearchX size={26} strokeWidth={1.75} />
                </span>
                <strong className="fr-empty-title">{needle ? "No friends match" : "No friends yet"}</strong>
                <p className="fr-empty-sub">{needle ? "Try a different name or username." : "Find people by their name or @username above."}</p>
              </div>
            )
          )}
        </section>
      </div>
    </div>
  );
}
