import { beforeEach, describe, expect, it } from "vitest";
import { getTaskAttachments } from "@/lib/dal/attachments";
import { getTaskComments } from "@/lib/dal/comments";
import { deleteCommentWithAttachments } from "@/lib/cascade";
import { deleteFile } from "@/lib/cloudinary";
import {
  Attachment,
  Comment,
  makeProject,
  makeTask,
  makeUser,
  makeWorkspace,
  resetDb,
} from "./helpers";

beforeEach(async () => {
  await resetDb();
});

async function seed() {
  const alice = await makeUser("Alice");
  const workspace = await makeWorkspace("ws-a", alice);
  const project = await makeProject(workspace, alice, "Project A");
  const task = await makeTask(project, alice, { title: "Task A" });
  return { alice, workspace, project, task };
}

describe("getTaskAttachments", () => {
  it("excludes attachments that belong to a comment", async () => {
    const { alice, workspace, task } = await seed();

    const comment = await Comment.create({
      taskId: task._id,
      userId: alice._id,
      content: "hello",
    });

    await Attachment.create({
      taskId: task._id,
      workspaceId: workspace._id,
      uploadedBy: alice._id,
      url: "https://example.com/task-file.png",
      publicId: "task-file",
      fileName: "task-file.png",
      fileSize: 100,
      format: "png",
      resourceType: "image",
    });

    await Attachment.create({
      taskId: task._id,
      commentId: comment._id,
      workspaceId: workspace._id,
      uploadedBy: alice._id,
      url: "https://example.com/comment-file.png",
      publicId: "comment-file",
      fileName: "comment-file.png",
      fileSize: 100,
      format: "png",
      resourceType: "image",
    });

    const attachments = await getTaskAttachments(task._id.toString());

    expect(attachments).toHaveLength(1);
    expect(attachments[0].fileName).toBe("task-file.png");
  });
});

describe("getTaskComments", () => {
  it("groups each comment's attachments correctly", async () => {
    const { alice, workspace, task } = await seed();

    const commentA = await Comment.create({
      taskId: task._id,
      userId: alice._id,
      content: "first",
    });
    const commentB = await Comment.create({
      taskId: task._id,
      userId: alice._id,
      content: "second",
    });

    await Attachment.create({
      taskId: task._id,
      commentId: commentA._id,
      workspaceId: workspace._id,
      uploadedBy: alice._id,
      url: "https://example.com/a.png",
      publicId: "a",
      fileName: "a.png",
      fileSize: 50,
      format: "png",
      resourceType: "image",
    });

    const comments = await getTaskComments(task._id.toString());
    const resultA = comments.find((c) => c._id === commentA._id.toString());
    const resultB = comments.find((c) => c._id === commentB._id.toString());

    expect(resultA?.attachments).toHaveLength(1);
    expect(resultA?.attachments[0].fileName).toBe("a.png");
    expect(resultB?.attachments).toHaveLength(0);
  });
});

describe("deleteCommentWithAttachments", () => {
  it("deletes the comment and its attachments, and calls Cloudinary cleanup", async () => {
    const { alice, workspace, task } = await seed();

    const comment = await Comment.create({
      taskId: task._id,
      userId: alice._id,
      content: "to be deleted",
    });

    const attachment = await Attachment.create({
      taskId: task._id,
      commentId: comment._id,
      workspaceId: workspace._id,
      uploadedBy: alice._id,
      url: "https://example.com/a.png",
      publicId: "public-id-a",
      fileName: "a.png",
      fileSize: 50,
      format: "png",
      resourceType: "image",
    });

    await deleteCommentWithAttachments(comment._id);

    const remainingComment = await Comment.findById(comment._id).lean();
    const remainingAttachment = await Attachment.findById(attachment._id).lean();

    expect(remainingComment).toBeNull();
    expect(remainingAttachment).toBeNull();
    expect(deleteFile).toHaveBeenCalledWith("public-id-a", "image");
  });

  it("does nothing extra when the comment has no attachments", async () => {
    const { alice, task } = await seed();

    const comment = await Comment.create({
      taskId: task._id,
      userId: alice._id,
      content: "no attachments",
    });

    await deleteCommentWithAttachments(comment._id);

    const remainingComment = await Comment.findById(comment._id).lean();
    expect(remainingComment).toBeNull();
    expect(deleteFile).not.toHaveBeenCalled();
  });
});
