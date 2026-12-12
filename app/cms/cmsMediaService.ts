import { supabase } from "@/lib/supabase";

const BUCKET = "cms-media";

export type CMSMedia = {
  name: string;
  path: string;
  publicUrl: string;
  size: number;
  createdAt: string;
};

type StorageFile = {
  name: string;
  metadata?: {
    size?: number;
  } | null;
  created_at?: string;
};

async function getCurrentUserId(): Promise<string> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error("Please log in to manage media.");
  }

  return user.id;
}

export async function uploadCMSMedia(
  file: File
): Promise<CMSMedia> {
  const userId = await getCurrentUserId();

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("Only JPG, PNG, WEBP, and GIF images are allowed.");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("Image size must be 5 MB or less.");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
  const path = `${userId}/${crypto.randomUUID()}-${safeName}`;

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, file, {
      contentType: file.type,
      upsert: false,
    });

  if (error) throw error;

  const { data } = supabase.storage
    .from(BUCKET)
    .getPublicUrl(path);

  return {
    name: file.name,
    path,
    publicUrl: data.publicUrl,
    size: file.size,
    createdAt: new Date().toISOString(),
  };
}

export async function getCMSMedia(): Promise<CMSMedia[]> {
  const userId = await getCurrentUserId();

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .list(userId, {
      limit: 100,
      sortBy: {
        column: "created_at",
        order: "desc",
      },
    });

  if (error) throw error;

  const files: StorageFile[] = (data ?? []) as StorageFile[];

  return files
    .filter((file: StorageFile) => Boolean(file.name))
    .map((file: StorageFile): CMSMedia => {
      const path = `${userId}/${file.name}`;

      const { data: publicData } = supabase.storage
        .from(BUCKET)
        .getPublicUrl(path);

      return {
        name: file.name,
        path,
        publicUrl: publicData.publicUrl,
        size: file.metadata?.size ?? 0,
        createdAt: file.created_at ?? "",
      };
    });
}

export async function deleteCMSMedia(
  path: string
): Promise<void> {
  const userId = await getCurrentUserId();

  if (!path.startsWith(`${userId}/`)) {
    throw new Error("You can only delete your own media.");
  }

  const { error } = await supabase.storage
    .from(BUCKET)
    .remove([path]);

  if (error) throw error;
}