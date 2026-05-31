import { User } from "../models/user.models.js";
import { Comment } from "../models/comment.models.js";
import { Post } from "../models/post.models.js";

export const createComment = async (req, res) => {
  try {
    const { userId } = req;
    
    // 🔥 CRITICAL FIX 1: We must destructure exactly "ParentcommentId" (Capital P) to match your route!
    const { postId, ParentcommentId } = req.params; 
    
    // 🔥 CRITICAL FIX 2: We also pull from req.body as a bulletproof backup
    const { content, parentComment, commentId } = req.body;

    if (!content || !postId) {
      return res.status(400).json({ message: "Missing content or post ID" });
    }

    // 🔥 CRITICAL FIX 3: Combine all possible ways the ID could have been sent
    const finalParentId = ParentcommentId || parentComment || commentId || null;

    const newComment = await Comment.create({
      user: userId,
      parentComment: finalParentId, // It will finally save the ID here!
      post: postId,
      content,
    });

    // Populate the user AND the parentComment so the frontend has the full tree
    const populatedComment = await Comment.findById(newComment._id)
      .populate("user", "userName profileUrl accountType")
      .populate("parentComment"); 

    await Post.findByIdAndUpdate(postId, { $push: { comments: newComment._id } });
    await User.findByIdAndUpdate(userId, { $push: { comments: newComment._id } });

    return res.status(201).json({
      message: "Comment created successfully",
      comment: populatedComment,
    });
  } catch (error) {
    return res.status(500).json({ message: "Error in createComment", error: error.message });
  }
};

export const getComment = async (req, res) => {
  try {
    const { commentId } = req.params;

    const comment = await Comment.findById(commentId).populate(
      "user",
      "userName profileUrl accountType"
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
    
    // Ensure we populate the user AND everything needed for the UI
    const comments = await Comment.find({ post: postId })
      .sort({ createdAt: -1 })
      .populate("user", "userName profileUrl accountType"); 
    
    // If 'likes' and 'dislikes' are arrays of ObjectIds, 
    // they are available on the document automatically.

    return res.status(200).json({ comments });
  } catch (error) {
    return res.status(500).json({ 
      message: "Error fetching all comments", 
      error: error.message 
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
      error: error.message 
    });
  }
};

export const editComment = async (req, res) => {
  try {
    const { userId } = req;
    const { commentId } = req.params;
    const { content } = req.body;

    // Removed postId check as it isn't utilized in the database query
    if (!content || !commentId) {
      return res.status(400).json({ message: "Missing required fields: content or commentId" });
    }
    
    const updatedComment = await Comment.findOneAndUpdate(
      { _id: commentId, user: userId },
      { content },
      { new: true }
    );
    
    if (!updatedComment) {
      return res.status(404).json({ message: "Couldn't find comment or you are not authorized" });
    }
    
    return res.status(200).json({ 
      message: "Updated successfully", 
      updatedComment 
    });
  } catch (error) {
    return res.status(500).json({ 
      message: "Something went wrong in comment edit controller",
      error: error.message
    });
  }
};

export const deleteComment = async (req, res) => {
  try {
    const { userId } = req;
    const { commentId } = req.params;
    
    const requestingUser = await User.findById(userId).select("accountType");
    
    if (!requestingUser) {
      return res.status(404).json({ message: "User executing deletion not found" });
    }

    let softDeletedComment;

    if (requestingUser.accountType === "admin") {
      softDeletedComment = await Comment.findByIdAndUpdate(
        commentId,
        { content: "[Deleted by Admin]" },
        { new: true }
      );
    } else {
      softDeletedComment = await Comment.findOneAndUpdate(
        { _id: commentId, user: userId },
        { content: "[Deleted]" },
        { new: true }
      );
    }

    if (!softDeletedComment) {
      return res.status(404).json({ message: "Comment doesn't exist or you are not authorized" });
    }
    
    return res.status(200).json({
      message: "Comment deleted successfully",
      comment: softDeletedComment,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Something went wrong in comment delete controller",
      error: error.message,
    });
  }
};