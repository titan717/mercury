import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { Avatar, Button, ListItem, Toggle } from "./index";

describe("base UI kit micro-interactions keep their public API", () => {
  it("Button forwards refs, clicks and disables while loading", async () => {
    const ref = createRef<HTMLButtonElement>();
    const onClick = vi.fn();
    const { rerender } = render(
      <Button ref={ref} onClick={onClick} variant="secondary" type="submit">
        Save
      </Button>,
    );
    expect(ref.current).toBeInstanceOf(HTMLButtonElement);
    expect(ref.current).toHaveClass("btn", "btn-secondary", "btn-md");
    expect(ref.current).toHaveAttribute("type", "submit");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledOnce();
    rerender(
      <Button ref={ref} onClick={onClick} loading>
        Save
      </Button>,
    );
    expect(screen.getByRole("button")).toBeDisabled();
    expect(screen.getByRole("button")).toHaveAttribute("aria-busy", "true");
  });

  it("Toggle flips and stops propagation", async () => {
    const onChange = vi.fn();
    const parent = vi.fn();
    render(
      <div onClick={parent}>
        <Toggle checked={false} onChange={onChange} label="Sounds" />
      </div>,
    );
    const sw = screen.getByRole("switch", { name: "Sounds" });
    expect(sw).toHaveAttribute("aria-checked", "false");
    await userEvent.click(sw);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(parent).not.toHaveBeenCalled();
  });

  it("ListItem is a button only when clickable", async () => {
    const onClick = vi.fn();
    const { rerender } = render(<ListItem title="Row" onClick={onClick} />);
    await userEvent.click(screen.getByRole("button", { name: "Row" }));
    expect(onClick).toHaveBeenCalledOnce();
    rerender(<ListItem title="Static" />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("Avatar follows the Appearance shape unless one is passed, and draws orbit rings", () => {
    const { rerender } = render(<Avatar name="Ava Chen" online />);
    const el = screen.getByRole("img", { name: "Ava Chen" });
    expect(el).toHaveClass("avatar-auto");
    expect(el.querySelector(".presence")).toHaveClass("is-online", "presence-dot");
    rerender(<Avatar name="Ava Chen" shape="circle" orbit="new" />);
    expect(screen.getByRole("img")).toHaveClass("avatar-circle", "avatar-orbit", "is-new");
  });
});
