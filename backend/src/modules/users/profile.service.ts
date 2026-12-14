import { prisma } from "../../services/prisma";
import { deleteStoredFile, saveFile, validateUpload } from "../../services/storage";
import { profileSchema } from "@shared/validators";
import { parseInput } from "../../validators/parse";

export async function getProfile(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      roles: true,
      createdAt: true,
      profile: true,
    },
  });
  return user;
}

export async function updateProfile(userId: string, input: unknown) {
  const data = parseInput(profileSchema, input);
  await prisma.user.update({
    where: { id: userId },
    data: {
      fullName: data.fullName,
      profile: {
        upsert: {
          create: {
            phone: data.phone,
            district: data.district,
            position: data.position,
            dominantFoot: data.dominantFoot,
            skillLevel: data.skillLevel,
          },
          update: {
            phone: data.phone,
            district: data.district,
            position: data.position,
            dominantFoot: data.dominantFoot,
            skillLevel: data.skillLevel,
          },
        },
      },
    },
  });
  return getProfile(userId);
}

export async function updateAvatar(userId: string, file: unknown) {
  const validated = await validateUpload(file, "image");
  const key = await saveFile(`avatars/${userId}`, validated.buffer, validated.ext);
  const previous = await prisma.profile.findUnique({ where: { userId }, select: { avatarKey: true } });
  await prisma.profile.upsert({
    where: { userId },
    create: { userId, avatarKey: key },
    update: { avatarKey: key },
  });
  if (previous?.avatarKey) await deleteStoredFile(previous.avatarKey);
  return key;
}

export async function removeAvatar(userId: string) {
  const previous = await prisma.profile.findUnique({ where: { userId }, select: { avatarKey: true } });
  if (previous?.avatarKey) {
    await prisma.profile.update({ where: { userId }, data: { avatarKey: null } });
    await deleteStoredFile(previous.avatarKey);
  }
}
