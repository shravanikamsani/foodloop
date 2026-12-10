const mongoose = require("mongoose");

const foodRequestSchema = new mongoose.Schema(
  {
    ngo: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    organizationName: { type: String, required: true },
    targetArea: { type: String, required: true },
    location: {
      type: {
        type: String,
        enum: ["Point"],
        default: "Point",
      },
      coordinates: { type: [Number], default: [0, 0] }, // [lng, lat]
      address: { type: String, default: "" },
    },
    requestedMeals: { type: Number, required: true },
    foodCategory: {
      type: String,
      enum: ["Veg", "Non-Veg", "Any"],
      default: "Veg",
    },
    mealType: {
      type: String,
      default: "Cooked Meals",
    },
    urgency: {
      type: String,
      enum: ["normal", "high", "critical"],
      default: "normal",
    },
    status: {
      type: String,
      enum: ["open", "partially_fulfilled", "fulfilled", "cancelled"],
      default: "open",
    },
    fulfilledMeals: { type: Number, default: 0 },
    neededByDate: { type: Date, required: true },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

foodRequestSchema.index({ location: "2dsphere" });
foodRequestSchema.index({ neededByDate: 1 });
foodRequestSchema.index({ targetArea: 1 });

module.exports = mongoose.model("FoodRequest", foodRequestSchema);

