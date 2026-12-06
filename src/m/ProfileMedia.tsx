/* Profile photo and banner. Both save the moment you pick them, with clear feedback for
   every path: uploading, saved, removed, undo, and each way a file can be rejected. */
import { useRef, useState } from "react";
import type { User } from "@shared";
import { api, errorMessage } from "../lib/api";
import { USE_MOCKS } from "../config";
import { uploadAttachment } from "../lib/media";
import { ImageInputError, checkImageFile, cropImage } from "../lib/imageCrop";
import { useSession } from "../stores/session";
import { useChat } from "../stores/chat";
import { toast } from "../stores/toast";
import { Avatar, Btn } from "./kit";
import { Px } from "./px";
import { BANNERS, Cover, parseBanner } from "./ProfileCard";
import type { Tone } from "../lib/onboarding";

type Field = "avatar_url" | "banner";

function asDataUrl(f: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Couldn't read that file"));
    r.readAsDataURL(f);
  });
}

async function save(patch: Partial<Pick<User, Field>>) {
  const u = await api("PATCH /v1/me", { body: patch });
  useSession.getState().setUser(u);
  useChat.getState().rememberUsers([u]);
  return u;
}

export function ProfileMedia({ user, tone }: { user: User; tone: Tone }) {
  const photoRef = useRef<HTMLInputElement>(null);
  const bannerRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState<Field | null>(null);
  const [progress, setProgress] = useState(0);
  const current = parseBanner(user.banner);

  const apply = async (field: Field, value: string | null, done: string) => {
    const before = user[field] ?? null;
    try {
      await save({ [field]: value });
      toast.success(done, {
        action: {
          label: "Undo",
          onClick: () => void save({ [field]: before }).catch((e) => toast.error(errorMessage(e))),
        },
      });
    } catch (e) {
      toast.error(errorMessage(e));
    }
  };

  const upload = async (field: Field, file?: File) => {
    if (!file) return;
    setBusy(field);
    setProgress(0);
    try {
      checkImageFile(file);
      const shaped = field === "avatar_url" ? await cropImage(file, 512, 512, "avatar") : await cropImage(file, 1500, 500, "banner");
      const url = USE_MOCKS ? await asDataUrl(shaped) : (await uploadAttachment(shaped, setProgress)).url;
      await apply(field, url, field === "avatar_url" ? "Profile photo updated" : "Banner updated");
    } catch (e) {
      toast.error(e instanceof ImageInputError ? e.message : errorMessage(e));
    } finally {
      setBusy(null);
      if (photoRef.current) photoRef.current.value = "";
      if (bannerRef.current) bannerRef.current.value = "";
    }
  };

  const onDrop = (field: Field) => (e: React.DragEvent) => {
    e.preventDefault();
    void upload(field, e.dataTransfer.files?.[0]);
  };

  return (
    <section className="pe-card pe-media" data-tone={tone}>
      <div className="pe-label">
        Photo
        <span>Square works best. We crop to the centre and remove location data.</span>
      </div>
      <div className="pe-photo-row" onDragOver={(e) => e.preventDefault()} onDrop={onDrop("avatar_url")}>
        <button
          type="button"
          className="pe-photo-btn"
          data-busy={busy === "avatar_url" || undefined}
          onClick={() => photoRef.current?.click()}
          aria-label={user.avatar_url ? "Change profile photo" : "Add profile photo"}
          aria-busy={busy === "avatar_url"}
        >
          <Avatar user={user} size={72} square />
          <span className="pe-cam" aria-hidden>
            <Px name={busy === "avatar_url" ? "clock" : "image"} size={13} bevel={false} />
          </span>
        </button>
        <div className="pe-photo-actions">
          <Btn type="button" tone="ghost" onClick={() => photoRef.current?.click()} busy={busy === "avatar_url"}>
            {busy === "avatar_url" && progress > 0 && progress < 1
              ? `Uploading ${Math.round(progress * 100)}%`
              : user.avatar_url
                ? "Change photo"
                : "Upload photo"}
          </Btn>
          {user.avatar_url && (
            <Btn type="button" tone="ghost" disabled={!!busy} onClick={() => void apply("avatar_url", null, "Photo removed")}>
              Remove
            </Btn>
          )}
        </div>
        <input ref={photoRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden onChange={(e) => void upload("avatar_url", e.target.files?.[0])} />
      </div>

      <div className="pe-label" id="pe-banner-label">
        Banner
        <span>The cover at the top of your profile card. Moving covers pause when Reduce motion is on. GIFs work too.</span>
      </div>
      <div className="pe-banners" role="radiogroup" aria-labelledby="pe-banner-label" onDragOver={(e) => e.preventDefault()} onDrop={onDrop("banner")}>
        {BANNERS.map((b) => {
          const on = !current.image && current.preset === b.id;
          return (
            <button
              key={b.id}
              type="button"
              role="radio"
              aria-checked={on}
              className="pe-banner"
              disabled={!!busy}
              onClick={() => !on && void apply("banner", b.id === "blocks" ? null : `preset:${b.id}`, `${b.name} banner on`)}
            >
              <Cover seed={user.id} count={8} banner={`preset:${b.id}`} />
              <span>
                {b.name}
                {"animated" in b && <em className="pe-moving">Moving</em>}
              </span>
            </button>
          );
        })}
        {current.image && (
          <button type="button" role="radio" aria-checked className="pe-banner" onClick={() => bannerRef.current?.click()}>
            <Cover seed={user.id} count={8} banner={user.banner} />
            <span>Your image</span>
          </button>
        )}
        <button
          type="button"
          className="pe-banner"
          onClick={() => bannerRef.current?.click()}
          disabled={!!busy}
          aria-busy={busy === "banner"}
          aria-label="Upload a banner image"
        >
          <span className="pe-banner-add" aria-hidden>
            <Px name={busy === "banner" ? "clock" : "plus"} size={14} bevel={false} />
          </span>
          <span>{busy === "banner" ? (progress > 0 && progress < 1 ? `${Math.round(progress * 100)}%` : "Saving") : "Upload"}</span>
        </button>
        <input ref={bannerRef} type="file" accept="image/png,image/jpeg,image/webp,image/avif" hidden onChange={(e) => void upload("banner", e.target.files?.[0])} />
      </div>
    </section>
  );
}
