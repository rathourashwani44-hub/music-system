import mongoose from 'mongoose';

const albumSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 400, default: '' },
    cover: { type: String, default: null }, 
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    sourceFolder: { type: String, default: null, index: true, sparse: true }, 
  },
  { timestamps: true, toJSON: { virtuals: true }, toObject: { virtuals: true } }
);

albumSchema.virtual('coverUrl').get(function () {
  return this.cover ? `/uploads/covers/${this.cover}` : null;
});

albumSchema.set('toJSON', {
  virtuals: true,
  transform: (_d, ret) => {
    delete ret.id;
    delete ret.__v;
    delete ret.sourceFolder;
    return ret;
  },
});

export default mongoose.model('Album', albumSchema);
