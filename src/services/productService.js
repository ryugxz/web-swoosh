import { productRepository } from '../repositories/productRepository';
import { handleSupabaseError } from '../utils/errors';
import { uploadFile } from '../utils/storageHelper';
import { BUCKETS } from '../constants/types';
import { generateSlug } from '../utils/slugify';

class ProductService {
  async getProducts() {
    try {
      return await productRepository.findAll();
    } catch (error) {
      handleSupabaseError(error, 'Failed to fetch products');
    }
  }

  async getActiveProducts() {
    try {
      return await productRepository.findActive();
    } catch (error) {
      handleSupabaseError(error, 'Failed to fetch products');
    }
  }

  async getProductBySlug(slug) {
    try {
      return await productRepository.findBySlug(slug);
    } catch (error) {
      handleSupabaseError(error, 'Failed to fetch product');
    }
  }

  async createProduct(productData, imageFile = null) {
    try {
      let data = { ...productData };
      if (!data.slug) {
        data.slug = generateSlug(data.name);
      }
      const product = await productRepository.create(data);

      if (imageFile) {
        const path = `${product.id}/product-${Date.now()}`;
        const url = await uploadFile(BUCKETS.PRODUCTS, path, imageFile);
        return await productRepository.update(product.id, { image_url: url });
      }

      return product;
    } catch (error) {
      handleSupabaseError(error, 'Failed to create product');
    }
  }

  async updateProduct(id, productData, imageFile = null) {
    try {
      let data = { ...productData };
      if (imageFile) {
        const path = `${id}/product-${Date.now()}`;
        const url = await uploadFile(BUCKETS.PRODUCTS, path, imageFile);
        data.image_url = url;
      }
      return await productRepository.update(id, data);
    } catch (error) {
      handleSupabaseError(error, 'Failed to update product');
    }
  }

  async deleteProduct(id) {
    try {
      return await productRepository.delete(id);
    } catch (error) {
      handleSupabaseError(error, 'Failed to delete product');
    }
  }
}

export const productService = new ProductService();
