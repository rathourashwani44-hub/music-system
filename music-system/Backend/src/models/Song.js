import mongoose from 'mongoose';

const songSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 160 },
    artist: { type: String, required: [true, 'Artist is required'], trim: true, maxlength: 120 },
    genre: { type: String, trim: true, maxlength: 40, default: 'Music' },
    album: { type: mongoose.Schema.Types.ObjectId, ref: 'Album', default: null },
    duration: { type: Number, default: 0 }, 
    audio: {
      filename: { type: String, required: true }, 
      mimetype: { type: String, default: 'audio/mpeg' },
      size: { type: Number, default: 0 },
    },
    cover: { type: String, default: null },
    plays: { type: Number, default: 0 },
    likes: { type: Number, default: 0 },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    sourcePath: { type: String, default: null, index: true, sparse: true },
  },
  { timestamps: true }
);

songSchema.index({ title: 1 });
songSchema.index({ artist: 1 });
songSchema.index({ plays: -1 });
songSchema.index({ createdAt: -1 });

songSchema.virtual('coverUrl').get(function () {
  const file = this.cover || this.album?.cover;
  return file ? `/uploads/covers/${file}` : null;
});
songSchema.virtual('streamUrl').get(function () {
  return `/api/songs/${this._id}/stream`;
});


songSchema.set('toJSON', {
  virtuals: true,
  transform: (_doc, ret) => {
    delete ret.audio;
    delete ret.sourcePath;
    delete ret.id;
    delete ret.__v;
    return ret;
  },
});

export default mongoose.model('Song', songSchema);
