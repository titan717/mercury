import { beforeEach, describe, expect, it } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { AddFriendsPage } from "./AddFriendsPage";
import { renderAt, resetSettings, signInDemo } from "../../test/utils";
import { useFriends } from "../../stores/friends";
import { getDB } from "../../api/mock/db";

describe("Add friends", () => {
  beforeEach(() => {
    signInDemo();
    resetSettings({ reduceMotion: true });
    useFriends.getState().reset();
  });

  it("shows the header, search, hint and chip", () => {
    renderAt(<AddFriendsPage />);
    expect(screen.getByRole("heading", { name: "Friends" })).toBeInTheDocument();
    expect(screen.getByText("Find, add, and message people")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add by username" })).toBeInTheDocument();
    expect(screen.getByLabelText("Search friends by name, or anyone by username")).toBeInTheDocument();
  });

  it("finds anyone by username and adds them as a friend", async () => {
    renderAt(<AddFriendsPage />);
    const input = screen.getByLabelText("Search friends by name, or anyone by username");
    fireEvent.change(input, { target: { value: "@ogathul" } });

    expect(await screen.findByRole("heading", { name: "People" })).toBeInTheDocument();
    expect(await screen.findByText("Athul Sudheesh")).toBeInTheDocument();
    expect(screen.getByText("@ogathul")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Add$/ }));
    await waitFor(() => expect(getDB().friends).toContain("u_athul"));
    // Added people leave the People card and show up under Friends.
    await waitFor(() => expect(useFriends.getState().friends.map((f) => f.username)).toContain("ogathul"));
    expect(screen.getByLabelText("1 friends")).toBeInTheDocument();
    expect(screen.getAllByText("Athul Sudheesh")).toHaveLength(1);
  });

  it("shows the no-match empty state when no friend matches the query", async () => {
    renderAt(<AddFriendsPage />);
    const input = screen.getByLabelText("Search friends by name, or anyone by username");
    fireEvent.change(input, { target: { value: "zzzz" } });

    expect(await screen.findByText("No friends match")).toBeInTheDocument();
    expect(screen.getByText("Try a different name or username.")).toBeInTheDocument();
  });

  it("filters the friends list by name once you have friends", async () => {
    const db = getDB();
    db.friends.push("u_maya", "u_noah");
    useFriends.setState({ friends: db.users.filter((u) => db.friends.includes(u.id)), loaded: true });

    renderAt(<AddFriendsPage />);
    expect(screen.getByText("Maya Patel")).toBeInTheDocument();

    const input = screen.getByLabelText("Search friends by name, or anyone by username");
    fireEvent.change(input, { target: { value: "maya" } });
    expect(screen.getByText("Maya Patel")).toBeInTheDocument();
    expect(screen.queryByText("Noah Kim")).not.toBeInTheDocument();
  });
});
