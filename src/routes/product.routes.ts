import { Router } from 'express';
import {
  createProductController,
  deleteProductController,
  getProductController,
  listProductsController,
  updateProductController,
} from '../controllers/governance.controller';
import { requirePermission } from '../middlewares/permission.middleware';
import { validate } from '../middlewares/validate.middleware';
import {
  createProductBodySchema,
  productIdParamsSchema,
  updateProductBodySchema,
} from '../validators/governance.validator';

const productRoutes = Router();

productRoutes.get('/', listProductsController);
productRoutes.post('/', validate({ body: createProductBodySchema }), createProductController);
productRoutes.get(
  '/:productId',
  validate({ params: productIdParamsSchema }),
  requirePermission('view', 'product', 'productId'),
  getProductController,
);
productRoutes.patch(
  '/:productId',
  validate({ params: productIdParamsSchema, body: updateProductBodySchema }),
  requirePermission('admin', 'product', 'productId'),
  updateProductController,
);
productRoutes.delete(
  '/:productId',
  validate({ params: productIdParamsSchema }),
  requirePermission('admin', 'product', 'productId'),
  deleteProductController,
);

export default productRoutes;
