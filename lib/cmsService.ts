
import { supabase } from "./supabase";

export type CMSContent = {
  id: string;
  user_id: string;
  title: string;
  slug: string;
  description: string;
  content: string;
  type: "Page" | "Blog";
  status: "Draft" | "Published";
  created_at: string;
  updated_at: string;
};

export type CMSContentInput = {
  title: string;
  slug: string;
  description?: string;
  content?: string;
  type: "Page" | "Blog";
  status?: "Draft" | "Published";
};

// Get the logged-in user's CMS content
export async function getCMSContent(): Promise<CMSContent[]> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in to access CMS content.");
  }

  const { data, error } = await supabase
    .from("cms_content")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data || []) as CMSContent[];
}

// Create a page or blog post
export async function createCMSContent(
  input: CMSContentInput
): Promise<CMSContent> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in before creating content.");
  }

  const { data, error } = await supabase
    .from("cms_content")
    .insert({
      user_id: user.id,
      title: input.title,
      slug: input.slug,
      description: input.description || "",
      content: input.content || "",
      type: input.type,
      status: input.status || "Draft",
    })
    .select()
    .single();

  if (error) throw error;

  return data as CMSContent;
}

// Update an existing page or blog post
export async function updateCMSContent(
  id: string,
  updates: Partial<CMSContentInput>
): Promise<CMSContent> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in before updating content.");
  }

  const { data, error } = await supabase
    .from("cms_content")
    .update({
      ...updates,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single();

  if (error) throw error;

  return data as CMSContent;
}

// Delete a page or blog post
export async function deleteCMSContent(id: string): Promise<void> {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in before deleting content.");
  }

  const { error } = await supabase
    .from("cms_content")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) throw error;
}
