import { z } from "zod";
import { router, publicProcedure, protectedProcedure } from "../_shared/procedures";
import * as db from "../../_core/db";
import { pushReply } from "../../services/timestamp-audit/push-subscriptions";
export const pushRouter = router({
  getVapidPublicKey: publicProcedure.query(() => {
    return { publicKey: process.env.VAPID_PUBLIC_KEY || "" };
  }),

  subscribe: protectedProcedure.input(z.object({
    endpoint: z.string().url(),
    p256dh: z.string().refine(key => key.trim().length > 0, { message: "بيانات تفعيل الإشعارات غير مكتملة. أعد تفعيل الإشعارات." }),
    auth: z.string().refine(key => key.trim().length > 0, { message: "بيانات تفعيل الإشعارات غير مكتملة. أعد تفعيل الإشعارات." }),
    userAgent: z.string().optional(),
  })).mutation(async ({ input, ctx }) => {
    const savedId = await db.savePushSubscription({
      userId: ctx.user.id,
      endpoint: input.endpoint,
      p256dh: input.p256dh,
      auth: input.auth,
      userAgent: input.userAgent,
    });
    return pushReply("push.subscribe", ctx.user.id, savedId);
  }),

  unsubscribe: protectedProcedure.input(z.object({
    endpoint: z.string(),
  })).mutation(async ({ input, ctx }) => {
    const write = await db.deletePushSubscription(input.endpoint, ctx.user.role === "technician" ? ctx.user.id : undefined);
    return pushReply("push.unsubscribe", ctx.user.id, write);
  }),

  getStatus: protectedProcedure.query(async ({ ctx }) => {
    const subs = await db.getPushSubscriptionsByUser(ctx.user.id);
    return { subscribed: subs.length > 0, count: subs.length };
  }),
});
