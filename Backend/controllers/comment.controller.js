import { User } from "../models/user.models.js";
import { Comment } from "../models/comment.models.js";
import { Post } from "../models/post.models.js";

export const createComment = async (req, res) => {
  try {
    const { userId } = req;

    // Support both URL parameter casing configurations
    const { postId, ParentcommentId } = req.params;

    // Fetch parameters from body as fallback
    const { content, parentComment, commentId } = req.body;

    if (!content || !postId) {
      return res.status(400).json({ message: "Missing content or post ID" });
    }

    // Determine parent comment ID from available fields
    const finalParentId = ParentcommentId || parentComment || commentId || null;

    const newComment = await Comment.create({
      user: userId,
      parentComment: finalParentId,
      post: postId,
      content,
    });

    // Populate user details and parent comment hierarchy
    const populatedComment = await Comment.findById(newComment._id)
      .populate("user", "userName profileUrl accountType")
      .populate("parentComment");

    await Post.findByIdAndUpdate(postId, {
      $push: { comments: newComment._id },
    });
    await User.findByIdAndUpdate(userId, {
      $push: { comments: newComment._id },
    });

    return res.status(201).json({
      message: "Comment created successfully",
      comment: populatedComment,
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Error in createComment", error: error.message });
  }
};

export const getComment = async (req, res) => {
  try {
    const { commentId } = req.params;

    const comment = await Comment.findById(commentId).populate(
      "user",
      "userName profileUrl accountType",
    );

    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    return res.status(200).json({ comment });
  } catch (error) {
    return res.status(500).json({
      message: "Something went wrong in getComment",
      error: error.message,
    });
  }
};

export const getAllComment = async (req, res) => {
  try {
    const { postId } = req.params;

    // Include verification status and account type in user payload
    const comments = await Comment.find({ post: postId })
      .populate("user", "name userName profileUrl verified accountType")
      .sort({ createdAt: 1 });

    return res.status(200).json({ comments });
  } catch (error) {
    return res.status(500).json({
      message: "Something went wrong fetching comments",
      error: error.message,
    });
  }
};
export const getMyComments = async (req, res) => {
  try {
    const { userId } = req;

    const comments = await Comment.find({ user: userId })
      .populate("post", "title")
      .sort({ createdAt: -1 });

    return res.status(200).json({ comments });
  } catch (error) {
    return res.status(500).json({
      message: "Error fetching user comments",
      error: error.message,
    });
  }
};

export const editComment = async (req, res) => {
  try {
    const { userId } = req;
    const { commentId } = req.params;
    const { content } = req.body;

    if (!content || !commentId) {
      return res
        .status(400)
        .json({ message: "Missing required fields: content or commentId" });
    }

    const updatedComment = await Comment.findOneAndUpdate(
      { _id: commentId, user: userId },
      { content },
      { new: true },
    );

    if (!updatedComment) {
      return res
        .status(404)
        .json({ message: "Couldn't find comment or you are not authorized" });
    }

    return res.status(200).json({
      message: "Updated successfully",
      updatedComment,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Something went wrong in comment edit controller",
      error: error.message,
    });
  }
};

export const deleteComment = async (req, res) => {
  try {
    const { commentId } = req.params;

    // Retrieve the target comment
    const comment = await Comment.findById(commentId);
    if (!comment) {
      return res.status(404).json({ message: "Comment not found" });
    }

    // Check authorization: author or administrator role required
    const isAuthor = comment.user.toString() === req.user._id.toString();
    const isAdmin = req.user.accountType === "admin";

    if (!isAuthor && !isAdmin) {
      return res.status(403).json({
        message: "Unauthorized: You can only delete your own comments.",
      });
    }

    // Delete comment record
    await Comment.findByIdAndDelete(commentId);

    // Remove comment reference from parent post
    if (comment.post) {
      await Post.findByIdAndUpdate(comment.post, {
        $pull: { comments: commentId },
      });
    }

    return res.status(200).json({ message: "Comment deleted successfully" });
  } catch (error) {
    return res.status(500).json({
      message: "Something went wrong deleting the comment",
      error: error.message,
    });
  }
};
