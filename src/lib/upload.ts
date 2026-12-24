'use client';

import { uploadPicture } from '@/lib/img';

/** Upload an image to the public `product-images` bucket and return its URL. */
export const uploadImage = (file: File, folder = 'misc') => uploadPicture(file, folder);
