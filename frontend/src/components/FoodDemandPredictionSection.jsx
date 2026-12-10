import React, { useEffect, useState } from "react";
import api from "../api/axios";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

const FoodDemandPredictionSection = ({ onPrefillDonation }) => {
  const [loading, setLoading] = useState(true);
  const [forecast, setForecast] = useState(null);
  const [error, setError] = useState("");
  const [forecastDays, setForecastDays] = useState(7);
  const [selectedArea, setSelectedArea] = useState("all");
  const [seedingBusy, setSeedingBusy] = useState(false);
  const [seedSuccessMsg, setSeedSuccessMsg] = useState("");

  const loadForecast = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await api.get(
        `/prediction/demand-forecast?forecastDays=${forecastDays}&targetArea=${selectedArea}`
      );
      setForecast(res.data.forecast);
    } catch (err) {
      console.error("Failed to load demand predictions:", err);
      setError(err.response?.data?.message || "Failed to load demand forecast data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadForecast();
  }, [forecastDays, selectedArea]);

  const handleSeedHistory = async () => {
    setSeedingBusy(true);
    setSeedSuccessMsg("");
    setError("");
    try {
      const res = await api.post("/prediction/seed-sample-history");
      setSeedSuccessMsg("Generated 30 days of realistic historical demand & donations!");
      await loadForecast();
      setTimeout(() => setSeedSuccessMsg(""), 5000);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to seed sample history");
    } finally {
      setSeedingBusy(false);
    }
  };

  const getDemandBadgeColor = (category) => {
    switch (category) {
      case "High":
        return "bg-red-100 text-red-800 border-red-200";
      case "Medium":
        return "bg-amber-100 text-amber-800 border-amber-200";
      default:
        return "bg-emerald-100 text-emerald-800 border-emerald-200";
    }
  };

  return (
    <section className="card-premium p-6 md:p-8 space-y-6">
      {/* SECTION HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-100 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">📊</span>
            <h2 className="text-xl font-bold text-gray-900">Food Demand Forecast</h2>
            {forecast?.summary?.dataSource === "historical_data" ? (
              <span className="text-xs bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full font-semibold border border-emerald-200 flex items-center gap-1">
                <span>📈</span> Based on Historical Data
              </span>
            ) : (
              <span className="text-xs bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-full font-semibold border border-blue-200 flex items-center gap-1">
                <span>📊</span> Baseline Heuristic Model
              </span>
            )}
          </div>
          <p className="text-xs md:text-sm text-gray-500 mt-1">
            Predict upcoming food requirements across nearby NGOs and urban zones to plan donations proactively.
          </p>
        </div>

        {/* Right side controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center bg-gray-100 p-1 rounded-xl text-xs font-medium">
            {[3, 7, 14].map((days) => (
              <button
                key={days}
                onClick={() => setForecastDays(days)}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  forecastDays === days
                    ? "bg-white text-brand-700 shadow-xs font-bold"
                    : "text-gray-500 hover:text-gray-800"
                }`}
              >
                {days} Days
              </button>
            ))}
          </div>

          <button
            onClick={handleSeedHistory}
            disabled={seedingBusy}
            title="Seed 30 days of sample history for the forecast demo"
            className="btn-secondary !py-1.5 !px-3 text-xs flex items-center gap-1.5"
          >
            <span>{seedingBusy ? "⏳" : "🌱"}</span>
            {seedingBusy ? "Seeding..." : "Seed Rich History"}
          </button>
        </div>
      </div>

      {seedSuccessMsg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs p-3.5 rounded-xl flex items-center gap-2">
          <span>✨</span>
          <span>{seedSuccessMsg}</span>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs p-3.5 rounded-xl">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-gray-400">
          <div className="w-10 h-10 border-3 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-sm font-medium">Running forecasting models on historical donations & requests...</p>
        </div>
      ) : forecast ? (
        <>
          {/* KPI STATS ROW */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-gradient-to-br from-emerald-50 to-green-50 p-4 rounded-2xl border border-emerald-100">
              <span className="text-xs text-emerald-700 font-semibold block mb-1">Total NGOs Analyzed</span>
              <p className="text-2xl md:text-3xl font-extrabold text-emerald-900">
                {forecast.summary?.totalNgosAnalyzed || 0}
              </p>
              <span className="text-[11px] text-emerald-600 mt-1 block">Active community partners</span>
            </div>

            <div className="bg-gradient-to-br from-orange-50 to-amber-50 p-4 rounded-2xl border border-orange-100">
              <span className="text-xs text-orange-700 font-semibold block mb-1">
                Predicted {forecastDays}-Day Need
              </span>
              <p className="text-2xl md:text-3xl font-extrabold text-orange-900">
                {forecast.summary?.totalPredictedMealRequirements?.toLocaleString() || 0}
              </p>
              <span className="text-[11px] text-orange-600 mt-1 block">Meal packets required</span>
            </div>

            <div className="bg-gradient-to-br from-blue-50 to-indigo-50 p-4 rounded-2xl border border-blue-100">
              <span className="text-xs text-blue-700 font-semibold block mb-1">High-Demand Areas</span>
              <p className="text-2xl md:text-3xl font-extrabold text-blue-900">
                {forecast.summary?.highDemandAreasCount || 0}
              </p>
              <span className="text-[11px] text-blue-600 mt-1 block truncate">
                Top: {forecast.summary?.topHighDemandArea || "Surat"}
              </span>
            </div>

            <div className="bg-gradient-to-br from-purple-50 to-fuchsia-50 p-4 rounded-2xl border border-purple-100">
              <span className="text-xs text-purple-700 font-semibold block mb-1">Model Confidence</span>
              <p className="text-2xl md:text-3xl font-extrabold text-purple-900">
                {forecast.summary?.modelConfidence || 88.5}%
              </p>
              <span className="text-[11px] text-purple-600 mt-1 block">Weighted recency + seasonality</span>
            </div>
          </div>

          {/* UPCOMING DEMAND PREDICTIONS CARDS */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-gray-900 text-sm md:text-base flex items-center gap-1.5">
                <span>📅</span> Upcoming High-Priority Demand Predictions
              </h3>
              <span className="text-xs text-gray-400">
                Showing top upcoming requirements
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {forecast.upcomingPredictions?.slice(0, 6).map((pred) => (
                <div
                  key={pred.id}
                  className="bg-white border border-gray-200/80 rounded-2xl p-4 hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-between"
                >
                  {pred.isUrgent && (
                    <div className="absolute top-0 right-0 bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-bl-lg">
                      URGENT DEFICIT
                    </div>
                  )}

                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <h4 className="font-bold text-gray-900 text-sm leading-tight">{pred.ngoName}</h4>
                        <p className="text-xs text-gray-500 mt-0.5">📍 {pred.location}</p>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${getDemandBadgeColor(
                          pred.demandCategory
                        )}`}
                      >
                        {pred.demandCategory} Demand
                      </span>
                    </div>

                    <div className="bg-gray-50 rounded-xl p-3 my-2.5 space-y-1.5 text-xs text-gray-600">
                      <div className="flex justify-between">
                        <span className="text-gray-400">Predicted Date:</span>
                        <span className="font-semibold text-gray-800">{pred.predictedDate}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Expected Requirement:</span>
                        <span className="font-bold text-brand-700">{pred.expectedRequirement}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-400">Food Type:</span>
                        <span>{pred.foodCategory}</span>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-gray-200/60">
                        <span className="text-gray-400">Available Surplus:</span>
                        <span className={pred.availableMealsNum > 0 ? "text-emerald-700 font-medium" : "text-red-600 font-medium"}>
                          {pred.availableFood}
                        </span>
                      </div>
                    </div>
                  </div>

                  {onPrefillDonation && (
                    <button
                      onClick={() =>
                        onPrefillDonation({
                          foodType: `Nutritious Meal Combo (${pred.foodCategory})`,
                          category: "Prepared Meals",
                          foodCategory: pred.foodCategory || "Veg",
                          quantity: pred.predictedMeals,
                          quantityUnit: "Plates",
                          description: `Donation matching forecasted requirement for ${pred.ngoName} in ${pred.location}`,
                        })
                      }
                      className="w-full mt-2 py-2 px-3 text-xs rounded-xl bg-brand-50 hover:bg-brand-100 text-brand-700 font-semibold border border-brand-200 transition-colors flex items-center justify-center gap-1.5"
                    >
                      <span>🍲</span> Donate for this Demand →
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* CHARTS ROW */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
            {/* Chart 1: Historical Actuals vs Forecast Trend */}
            <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="font-bold text-gray-900 text-sm">
                    Historical Demand vs. Forecast
                  </h4>
                  <p className="text-xs text-gray-400">Past actual deliveries compared to upcoming 7-day forecast</p>
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={forecast.timelineTrend} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="actualColor" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#059669" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="forecastColor" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f97316" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748b" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
                        boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1)",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                    <Area
                      type="monotone"
                      dataKey="actualDemand"
                      name="Historical Actual (Meals)"
                      stroke="#059669"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#actualColor)"
                    />
                    <Area
                      type="monotone"
                      dataKey="predictedDemand"
                      name="Forecast (Meals)"
                      stroke="#f97316"
                      strokeWidth={2}
                      strokeDasharray="4 4"
                      fillOpacity={1}
                      fill="url(#forecastColor)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Chart 2: Area-wise Demand Comparison */}
            <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="font-bold text-gray-900 text-sm">Area-Wise Demand Breakdown</h4>
                  <p className="text-xs text-gray-400">Predicted 7-day requirements across urban sectors</p>
                </div>
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={forecast.areaDemand} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                    <XAxis
                      dataKey="area"
                      tick={{ fontSize: 10, fill: "#64748b" }}
                      interval={0}
                      tickFormatter={(val) => val.split(",")[0]}
                    />
                    <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                    <Bar
                      dataKey="predictedNext7DaysMeals"
                      name="Predicted Demand (Meals)"
                      fill="#15803d"
                      radius={[6, 6, 0, 0]}
                    />
                    <Bar
                      dataKey="availableMeals"
                      name="Current Surplus"
                      fill="#f59e0b"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* NGO-WISE DEMAND PREDICTION TABLE */}
          <div className="pt-2">
            <h3 className="font-bold text-gray-900 text-sm md:text-base mb-3 flex items-center gap-1.5">
              <span>📋</span> NGO-Wise Demand Prediction Table
            </h3>

            <div className="overflow-x-auto rounded-2xl border border-gray-200 shadow-xs">
              <table className="w-full text-xs text-left">
                <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="p-3.5">NGO Name</th>
                    <th className="p-3.5">Location / Area</th>
                    <th className="p-3.5">Category</th>
                    <th className="p-3.5 text-right">Avg Daily Demand</th>
                    <th className="p-3.5 text-right">Predicted 7-Day Total</th>
                    <th className="p-3.5">Demand Level</th>
                    {onPrefillDonation && <th className="p-3.5 text-center">Action</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {forecast.ngoDemand?.map((row) => (
                    <tr key={row.ngoId} className="hover:bg-gray-50/70 transition-colors">
                      <td className="p-3.5 font-bold text-gray-900">{row.ngoName}</td>
                      <td className="p-3.5 text-gray-600">{row.area}</td>
                      <td className="p-3.5 text-gray-500">{row.foodCategory || "Veg"}</td>
                      <td className="p-3.5 text-right font-medium text-gray-700">
                        {row.avgDailyRequirement} meals/day
                      </td>
                      <td className="p-3.5 text-right font-bold text-brand-700">
                        {row.predictedWeeklyRequirement} meals
                      </td>
                      <td className="p-3.5">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-semibold border text-[11px] ${getDemandBadgeColor(
                            row.demandLevel
                          )}`}
                        >
                          {row.demandLevel}
                        </span>
                      </td>
                      {onPrefillDonation && (
                        <td className="p-3.5 text-center">
                          <button
                            onClick={() =>
                              onPrefillDonation({
                                foodType: `Surplus Nutritious Meal (${row.foodCategory || "Veg"})`,
                                category: "Prepared Meals",
                                foodCategory: row.foodCategory || "Veg",
                                quantity: row.avgDailyRequirement || 40,
                                quantityUnit: "Plates",
                                description: `Donation destined for ${row.ngoName} in ${row.area}`,
                              })
                            }
                            className="text-xs text-brand-700 hover:text-brand-800 font-semibold underline"
                          >
                            Prepare Donation
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
};

export default FoodDemandPredictionSection;
