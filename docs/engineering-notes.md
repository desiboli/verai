# Engineering notes

Use these notes when changing the code they describe. Put new decisions in [ADRs](adr/) and protect observable behavior with tests.

## Database settings and diagnostics

- [Settings](../apps/backend/src/verai/core/config.py) load during application startup. Importing the API needs no configuration. Pydantic Settings resolves environment sources during validation and still requires the database URL.
- [Neon configuration](../neon.ts) gives new non-default branches a seven-day lifetime. Existing branches keep their settings. Each service loads its environment through Varlock. Migrations use the direct connection, separate from the pooler.
- The [backend engine](../apps/backend/src/verai/core/database.py) gives prepared statements unique names for pooled transactions. It translates libpq options before calling asyncpg. Missing TLS mode verifies the certificate and hostname. Repeated or unknown modes fail during startup. See [ADR 003](adr/003-backend-postgres-tls.md).
- Readiness reports an unreachable database for connection failures and timeouts. Unexpected errors must surface. Report only error class names because messages and nested driver causes can contain connection details. Check the [API tests](../apps/backend/tests/test_readiness.py) and [auth tests](../apps/server/src/readiness.test.ts) against the reserved `.invalid` domain. Keep the driver options in those fixtures. Assert the specific 503 response before inspecting its fields. A generic routing failure could otherwise satisfy a negative assertion.
- The [TLS tests](../apps/backend/tests/test_database_tls.py) isolate PostgreSQL and certificate environment variables, use a temporary key and fixed certificate dates, and require a recorded connection. A local listener can refuse TLS or present an untrusted certificate. Wait for the listener to stop before checking that it never received a startup message.

## Shared UI and Storybook

The [design system](design-system.md) and [ADR 002](adr/002-storybook-component-workshop.md) explain the Figma reference, Storybook isolation and browser projects. The [Button reference](../apps/storybook/src/components/button.reference.ts) comes from Knapp, Figma node 4:26. Update measurements only when the design changes. The Swedish desktop preview and the interaction tests share styles and fonts. Keep telemetry and static project metadata disabled. Pre-bundle shared UI dependencies to avoid mid-test reloads.

- Native disabled styling also covers a disabled fieldset. The outline color is set before focus so the ring appears immediately. Figma draws a stroke inside the frame, while the CSS border takes space. Reduce horizontal padding by its width. The quiet variant has no fill. [Input groups](../packages/ui/src/components/input-group.tsx) keep their own weight and icon sizing.
- A press moves the button 1px down through `active:not-aria-[haspopup]:translate-y-px`. Key the exclusion on `aria-haspopup`, which Base UI sets on menu, select, combobox, popover and dialog triggers: a trigger rendered with `render={<Button/>}` carries the trigger's `data-slot`, not the button's. Animate with Tailwind's `transition`, never `transition-all`, which also animates outline width and offset and makes the focus ring grow in. Under reduced motion the shift happens without animation. `transition` also fades opacity when `disabled` toggles, so a test that toggles it finishes transitions before reading opacity. A press on the top pixel row can lose its click, as in shadcn: the button moves away from the pointer before mouseup. A Base UI menu opens on mousedown and moves focus into the popup, which ends `:active` while the mouse is still held, so the menu trigger test reads the trigger inside its mousedown listener.
- [Class merging](../packages/ui/src/lib/utils.ts) needs the custom body sizes registered as font sizes so a text color can coexist with them.
- Use the overview for visual comparison. Test hover, press and Tab with real browser input. Move the pointer off the buttons before measuring, account for scrolling, and measure focus before any transition. Evaluate the final style after other transitions settle. Check font loading and normalize subpixel geometry before comparing measurements.

## Native scaffold

The [Babel transform](../apps/native/babel-plugins/hermes-async-arrow-rest-params.js) handles async arrows with rest parameters for Hermes in React Native 0.88. The synchronous wrapper collects arguments. Binding remains in the async arrow so default parameters retain their scope and binding errors reject the promise. Revisit this workaround when Hermes supports the original syntax. See [Expo issue 51842](https://github.com/expo/expo/issues/51842).

## Local tooling

The [file hook](../.claude/hooks/files.ts) checks parent paths even when creating files, since a parent can point outside the checkout. It rejects links and skips filenames that a formatter could expand as globs. Never include event payloads in diagnostics. [Agent timing](../.claude/hooks/activity.ts) writes only to an existing, opted-in local file. The [session hook](../.claude/hooks/session.sh) reports missing tools without installing anything or loading application settings.

BuildKit mounts development secrets during install and build. The [server runtime](../apps/server/Dockerfile) runs as the image's unprivileged user. Keep [Better-T-Stack metadata](../bts.jsonc) for its add command.
