import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import UploadBox from "./UploadBox";

const uploadDoc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/api", () => ({ uploadDoc }));

function makeFile(name: string, size: number, type = "") {
  const file = new File(["x"], name, { type });
  Object.defineProperty(file, "size", { value: size });
  return file;
}

describe("UploadBox", () => {
  beforeEach(() => {
    uploadDoc.mockReset();
  });

  it("rejects an unsupported file type without uploading", async () => {
    // applyAccept: false so the test can pick a file the input's accept filter would hide
    const user = userEvent.setup({ applyAccept: false });
    render(<UploadBox onUploaded={vi.fn()} />);

    await user.upload(screen.getByTestId("upload-input"), makeFile("photo.png", 1000, "image/png"));

    expect(screen.getByRole("alert")).toHaveTextContent("Only PDF, DOCX and TXT files are supported.");
    expect(uploadDoc).not.toHaveBeenCalled();
  });

  it("rejects a file over 10MB without uploading", async () => {
    const user = userEvent.setup();
    render(<UploadBox onUploaded={vi.fn()} />);

    await user.upload(screen.getByTestId("upload-input"), makeFile("big.pdf", 10 * 1024 * 1024 + 1, "application/pdf"));

    expect(screen.getByRole("alert")).toHaveTextContent("Files must be 10MB or smaller.");
    expect(uploadDoc).not.toHaveBeenCalled();
  });

  it("uploads a valid file and reports success", async () => {
    uploadDoc.mockResolvedValue("doc-id");
    const onUploaded = vi.fn();
    const user = userEvent.setup();
    render(<UploadBox onUploaded={onUploaded} />);

    await user.upload(screen.getByTestId("upload-input"), makeFile("notes.txt", 100, "text/plain"));

    expect(uploadDoc).toHaveBeenCalledOnce();
    expect(onUploaded).toHaveBeenCalledOnce();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the server's error message when the upload fails", async () => {
    uploadDoc.mockRejectedValue(new Error("You've hit the upload limit for this hour. Please try again later."));
    const onUploaded = vi.fn();
    const user = userEvent.setup();
    render(<UploadBox onUploaded={onUploaded} />);

    await user.upload(screen.getByTestId("upload-input"), makeFile("notes.txt", 100, "text/plain"));

    expect(await screen.findByRole("alert")).toHaveTextContent("upload limit");
    expect(onUploaded).not.toHaveBeenCalled();
  });

  it("can be opened with the keyboard", async () => {
    const user = userEvent.setup();
    render(<UploadBox onUploaded={vi.fn()} />);

    await user.tab();

    expect(screen.getByTestId("upload-input")).toHaveFocus();
  });
});
