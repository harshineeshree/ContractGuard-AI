import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  Alert,
  Badge,
  Button,
  Checklist,
  Count,
  cx,
  Highlight,
  IconButton,
  PasswordField,
  ProgressBar,
  SectionHeader,
  Sheet,
  SignHere,
  Spinner,
  StatePanel,
  stagger,
  Tabs,
  TextField,
} from "..";

describe("cx and stagger", () => {
  it("joins only truthy class names", () => {
    expect(cx("a", false, null, undefined, "", "b")).toBe("a b");
  });

  it("sets the stagger index as a CSS variable", () => {
    expect(stagger(3)).toEqual({ "--ds-stagger": 3 });
  });
});

describe("Button", () => {
  it("defaults to a non-submitting secondary button", () => {
    render(<Button>Refresh</Button>);
    const button = screen.getByRole("button", { name: "Refresh" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveClass("ds-button", "ds-button--secondary", "ds-button--md");
  });

  it("applies variant, size and block", () => {
    render(
      <Button variant="primary" size="lg" block>
        Analyze
      </Button>
    );
    expect(screen.getByRole("button")).toHaveClass(
      "ds-button--primary",
      "ds-button--lg",
      "ds-button--block"
    );
  });

  it("is busy and disabled while loading", async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Saving…
      </Button>
    );
    const button = screen.getByRole("button", { name: "Saving…" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button.querySelector(".ds-spinner")).not.toBeNull();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("calls onClick", async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    await userEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledOnce();
  });
});

describe("IconButton", () => {
  it("is named by its label and shows it as a tooltip", () => {
    render(
      <IconButton label="Remove file">
        <svg />
      </IconButton>
    );
    const button = screen.getByRole("button", { name: "Remove file" });
    expect(button).toHaveAttribute("title", "Remove file");
  });
});

describe("Badge and Count", () => {
  it.each(["high", "medium", "low", "neutral"] as const)("renders the %s tone", (tone) => {
    render(<Badge tone={tone}>Stamp</Badge>);
    expect(screen.getByText("Stamp")).toHaveClass("ds-badge", `ds-badge--${tone}`, "ds-badge--sm");
  });

  it("renders a count", () => {
    render(<Count>7</Count>);
    expect(screen.getByText("7")).toHaveClass("ds-count");
  });
});

describe("Alert", () => {
  it("announces danger alerts and can be dismissed", async () => {
    const onDismiss = vi.fn();
    render(
      <Alert tone="danger" title="Upload failed" onDismiss={onDismiss} dismissLabel="Dismiss error">
        Try again.
      </Alert>
    );
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Upload failed");
    expect(alert).toHaveTextContent("Try again.");
    await userEvent.click(screen.getByRole("button", { name: "Dismiss error" }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it("uses a polite status role for success and info", () => {
    render(<Alert tone="success">Saved</Alert>);
    expect(screen.getByRole("status")).toHaveTextContent("Saved");
  });

  it("renders an action", () => {
    render(<Alert action={<button>Retry</button>}>Failed</Alert>);
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("leaves out the icon in the inline variant", () => {
    const { container } = render(<Alert variant="inline">Note</Alert>);
    expect(container.querySelector(".ds-alert__icon")).toBeNull();
  });
});

describe("TextField", () => {
  function Controlled(props: { error?: string; hint?: string }) {
    const [value, setValue] = useState("");
    return <TextField label="Email" value={value} onChange={setValue} {...props} />;
  }

  it("is labelled and controlled", async () => {
    render(<Controlled />);
    const input = screen.getByLabelText("Email");
    await userEvent.type(input, "a@b.co");
    expect(input).toHaveValue("a@b.co");
  });

  it("links the error and hint to the input", () => {
    render(<Controlled error="Enter a valid email address." hint="Work email" />);
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Work email Enter a valid email address.");
  });

  it("isn't marked invalid without an error", () => {
    render(<Controlled />);
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid");
  });
});

describe("PasswordField", () => {
  it("toggles between hidden and shown", async () => {
    render(<PasswordField label="Password" value="Secret12" onChange={() => {}} />);
    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");

    await userEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(input).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide password" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  });
});

describe("Tabs", () => {
  const items = [
    { value: "a", label: "Alpha" },
    { value: "b", label: "Beta", count: 2 },
    { value: "c", label: "Gamma" },
  ];

  function Controlled({ mode }: { mode?: "tabs" | "filter" }) {
    const [value, setValue] = useState("a");
    return <Tabs items={items} value={value} onChange={setValue} label="Pick" mode={mode} idPrefix="t" />;
  }

  it("marks the selected tab and links it to its panel", () => {
    render(<Controlled />);
    expect(screen.getByRole("tablist", { name: "Pick" })).toBeInTheDocument();
    const alpha = screen.getByRole("tab", { name: "Alpha" });
    expect(alpha).toHaveAttribute("aria-selected", "true");
    expect(alpha).toHaveAttribute("aria-controls", "t-panel-a");
    expect(alpha).toHaveAttribute("id", "t-tab-a");
    expect(alpha).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("tab", { name: /Beta/ })).toHaveAttribute("tabindex", "-1");
  });

  it("moves with arrow keys, Home and End", async () => {
    render(<Controlled />);
    await userEvent.click(screen.getByRole("tab", { name: "Alpha" }));

    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: /Beta/ })).toHaveFocus();
    expect(screen.getByRole("tab", { name: /Beta/ })).toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{End}");
    expect(screen.getByRole("tab", { name: "Gamma" })).toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Alpha" })).toHaveAttribute("aria-selected", "true");

    await userEvent.keyboard("{ArrowLeft}");
    expect(screen.getByRole("tab", { name: "Gamma" })).toHaveFocus();

    await userEvent.keyboard("{Home}");
    expect(screen.getByRole("tab", { name: "Alpha" })).toHaveAttribute("aria-selected", "true");
  });

  it("works as a row of toggle buttons in filter mode", async () => {
    render(<Controlled mode="filter" />);
    expect(screen.getByRole("group", { name: "Pick" })).toBeInTheDocument();
    expect(screen.queryByRole("tab")).toBeNull();

    const beta = screen.getByRole("button", { name: "Beta 2" });
    await userEvent.click(beta);
    expect(beta).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "Alpha" })).toHaveAttribute("aria-pressed", "false");
  });
});

describe("Sheet", () => {
  it("renders the chosen element with elevation, padding and entrance", () => {
    render(
      <Sheet as="section" elevation="raised" padding="lg" enter stagger={2} aria-label="Upload">
        Body
      </Sheet>
    );
    const sheet = screen.getByRole("region", { name: "Upload" });
    expect(sheet.tagName).toBe("SECTION");
    expect(sheet).toHaveClass("ds-sheet", "ds-sheet--raised", "ds-sheet--pad-lg", "ds-enter");
    expect(sheet.style.getPropertyValue("--ds-stagger")).toBe("2");
  });

  it("doesn't animate unless asked", () => {
    render(<Sheet>Still</Sheet>);
    expect(screen.getByText("Still")).not.toHaveClass("ds-enter");
  });
});

describe("SectionHeader", () => {
  it("renders the heading level, subtitle and action", () => {
    render(
      <SectionHeader
        id="h"
        level={3}
        eyebrow="Step 1"
        title="Risks found"
        subtitle="a-very-long-file-name.pdf"
        truncateSubtitle
        action={<button>Download</button>}
      />
    );
    expect(screen.getByRole("heading", { level: 3, name: "Risks found" })).toHaveAttribute("id", "h");
    expect(screen.getByText("Step 1")).toHaveClass("ds-eyebrow");
    expect(screen.getByText("a-very-long-file-name.pdf")).toHaveAttribute(
      "title",
      "a-very-long-file-name.pdf"
    );
    expect(screen.getByRole("button", { name: "Download" })).toBeInTheDocument();
  });
});

describe("feedback pieces", () => {
  it("hides the spinner from screen readers", () => {
    const { container } = render(<Spinner />);
    expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
  });

  it("labels the progress bar", () => {
    render(<ProgressBar label="Analyzing nda.pdf" />);
    expect(screen.getByRole("progressbar", { name: "Analyzing nda.pdf" })).toBeInTheDocument();
  });

  it("shows a busy state panel with an action", () => {
    render(
      <StatePanel busy action={<button>Retry</button>}>
        Loading
      </StatePanel>
    );
    expect(screen.getByText("Loading").parentElement).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  it("shows or hides the sign-here flag", () => {
    const { rerender } = render(
      <SignHere label="START HERE">
        <button>Analyze</button>
      </SignHere>
    );
    expect(screen.getByText("START HERE")).toHaveAttribute("aria-hidden", "true");
    rerender(
      <SignHere label="START HERE" show={false}>
        <button>Analyze</button>
      </SignHere>
    );
    expect(screen.queryByText("START HERE")).toBeNull();
  });

  it("marks text with the highlighter", () => {
    render(<Highlight sweep>signing</Highlight>);
    const mark = screen.getByText("signing");
    expect(mark.tagName).toBe("MARK");
    expect(mark).toHaveClass("ds-highlight", "ds-highlight--sweep");
  });

  it("ticks off checklist items for screen readers too", () => {
    render(
      <Checklist
        label="Password rules"
        items={[
          { id: "a", label: "8+ characters", done: true },
          { id: "b", label: "A number", done: false },
        ]}
      />
    );
    const list = screen.getByRole("list", { name: "Password rules" });
    const [first, second] = screen.getAllByRole("listitem");
    expect(list).toBeInTheDocument();
    expect(first).toHaveClass("is-done");
    expect(first).toHaveTextContent("Done: 8+ characters");
    expect(second).toHaveTextContent("Not yet: A number");
  });
});
