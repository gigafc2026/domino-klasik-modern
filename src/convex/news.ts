import { v } from "convex/values";
import { query } from "./_generated/server";

export const list = query({
  args: { publishedOnly: v.optional(v.boolean()) },
  handler: async (ctx, args) => {
    const all = await ctx.db.query("news").order("desc").collect();
    return args.publishedOnly ? all.filter((n) => n.published) : all;
  },
});

export const get = query({
  args: { id: v.id("news") },
  handler: async (ctx, { id }) => await ctx.db.get(id),
});

export const latest = query({
  args: { limit: v.number() },
  handler: async (ctx, { limit }) => {
    const all = await ctx.db.query("news").order("desc").collect();
    return all.filter((n) => n.published).slice(0, limit);
  },
});
