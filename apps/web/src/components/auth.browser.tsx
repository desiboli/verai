import type { ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Toaster, toast } from "sonner";
import { afterEach, expect, it, onTestFinished, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import SignInForm from "./sign-in-form";
import SignUpForm from "./sign-up-form";
import UserMenu from "./user-menu";

const { authenticate, navigate } = vi.hoisted(() => {
  const authenticate = vi.fn<() => Promise<Response>>();
  const navigate = vi.fn<(options: { to: string }) => Promise<void>>();
  const fetch = window.fetch.bind(window);
  vi.stubGlobal("fetch", (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(input instanceof Request ? input.url : input, location.href);
    if (url.origin === location.origin) return fetch(input, init);
    if (url.pathname === "/api/auth/get-session") {
      return Promise.resolve(
        Response.json({ user: { name: "Testperson", email: "test@example.invalid" }, session: {} }),
      );
    }
    return authenticate();
  });
  return { authenticate, navigate };
});

vi.mock("varlock/env", () => ({ ENV: { VITE_SERVER_URL: "https://auth.example.invalid" } }));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));

function render(component: ReactNode) {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  root.render(
    <>
      {component}
      <Toaster />
    </>,
  );
  onTestFinished(() => {
    root.unmount();
    container.remove();
  });
}

afterEach(() => {
  toast.dismiss();
  vi.resetAllMocks();
});

async function submit(action: string) {
  if (action === "sign out") {
    await page.getByRole("button", { name: "Testperson" }).click();
    await page.getByRole("menuitem", { name: /sign out|logga ut/i }).click();
    return;
  }
  if (action === "sign up") await page.getByLabelText(/name|namn/i).fill("Testperson");
  await page.getByLabelText(/email|e-post/i).fill("test@example.invalid");
  await page.getByLabelText(/password|lösenord/i).fill("synthetic-value");
  await page
    .getByRole("button", {
      name: action === "sign up" ? /^(sign up|skapa konto)$/i : /^(sign in|logga in)$/i,
    })
    .click();
}

const actions = [
  ["sign in", <SignInForm key="SignInForm" onSwitchToSignUp={vi.fn<() => void>()} />, "/dashboard"],
  ["sign up", <SignUpForm key="SignUpForm" onSwitchToSignIn={vi.fn<() => void>()} />, "/dashboard"],
  ["sign out", <UserMenu key="UserMenu" />, "/"],
] as const;

async function expectFailure() {
  await expect.element(page.getByText(/kunde inte|det gick inte/i)).toBeVisible();
  expect(document.body.textContent).not.toMatch(/synthetic failure|successful/i);
}

it.each(actions)("shows a safe error if %s fails", async (action, component) => {
  authenticate.mockRejectedValue(new Error("synthetic failure"));
  render(component);
  await submit(action);
  await expectFailure();
  expect(navigate).not.toHaveBeenCalled();
});

it.each(actions)("does not expose server details if %s is denied", async (action, component) => {
  authenticate.mockImplementation(async () =>
    Response.json({ message: "synthetic failure" }, { status: 403 }),
  );
  render(component);
  await submit(action);
  await expectFailure();
  expect(navigate).not.toHaveBeenCalled();
});

it.each(actions)(
  "shows a safe error if navigation after %s fails",
  async (action, component, destination) => {
    authenticate.mockImplementation(async () => Response.json({ success: true }));
    navigate.mockRejectedValue(new Error("synthetic failure"));
    render(component);
    await submit(action);
    await expect
      .poll(() => navigate)
      .toHaveBeenCalledWith(expect.objectContaining({ to: destination }));
    await expectFailure();
  },
);
