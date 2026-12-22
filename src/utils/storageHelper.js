import { supabase } from '../lib/supabase';
import { handleSupabaseError } from './errors';

/**
 * Uploads a file to a specific Supabase storage bucket.
 * @param {string} bucketName - The name of the bucket (e.g., 'avatars', 'players')
 * @param {string} path - The path/filename inside the bucket
 * @param {File} file - The file object to upload
 * @param {Object} options - Additional options like upsert
 * @returns {Promise<string>} - The public URL of the uploaded file
 */
export const uploadFile = async (bucketName, path, file, options = { upsert: true }) => {
  try {
    const { data, error } = await supabase.storage
      .from(bucketName)
      .upload(path, file, options);

    if (error) throw error;

    // Return the public URL
    const { data: publicUrlData } = supabase.storage
      .from(bucketName)
      .getPublicUrl(data.path);

    return publicUrlData.publicUrl;
  } catch (error) {
    handleSupabaseError(error, `Failed to upload file to ${bucketName}`);
  }
};

/**
 * Deletes a file from a Supabase storage bucket.
 * @param {string} bucketName - The name of the bucket
 * @param {string} path - The path/filename to delete
 * @returns {Promise<void>}
 */
export const deleteFile = async (bucketName, path) => {
  try {
    const { error } = await supabase.storage
      .from(bucketName)
      .remove([path]);

    if (error) throw error;
  } catch (error) {
    handleSupabaseError(error, `Failed to delete file from ${bucketName}`);
  }
};
