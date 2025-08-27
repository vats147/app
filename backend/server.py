from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, date, timezone

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Product Models
class Product(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    image_url: Optional[str] = None
    price: float
    category: str
    description: Optional[str] = None
    expiration_date: Optional[str] = None  # ISO date string
    quantity: int
    low_stock_threshold: int = 5
    qr_code: Optional[str] = None  # QR code identifier
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ProductCreate(BaseModel):
    name: str
    image_url: Optional[str] = None
    price: float
    category: str
    description: Optional[str] = None
    expiration_date: Optional[str] = None
    quantity: int
    low_stock_threshold: int = 5
    qr_code: Optional[str] = None

class ProductUpdate(BaseModel):
    name: Optional[str] = None
    image_url: Optional[str] = None
    price: Optional[float] = None
    category: Optional[str] = None
    description: Optional[str] = None
    expiration_date: Optional[str] = None
    quantity: Optional[int] = None
    low_stock_threshold: Optional[int] = None
    qr_code: Optional[str] = None

class QuantityUpdate(BaseModel):
    amount: int
    action: str  # "reduce" or "add"

class QRScanRequest(BaseModel):
    qr_code: str
    quantity_to_reduce: int = 1

# Helper function to convert datetime objects for MongoDB
def prepare_for_mongo(data):
    if isinstance(data, dict):
        for key, value in data.items():
            if isinstance(value, datetime):
                data[key] = value.isoformat()
    return data

# Routes
@api_router.get("/")
async def root():
    return {"message": "Inventory Management System API"}

# Product CRUD operations
@api_router.post("/products", response_model=Product)
async def create_product(product: ProductCreate):
    product_dict = product.dict()
    product_obj = Product(**product_dict)
    product_data = prepare_for_mongo(product_obj.dict())
    
    await db.products.insert_one(product_data)
    return product_obj

@api_router.get("/products", response_model=List[Product])
async def get_products():
    products = await db.products.find().to_list(1000)
    return [Product(**product) for product in products]

@api_router.get("/products/{product_id}", response_model=Product)
async def get_product(product_id: str):
    product = await db.products.find_one({"id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return Product(**product)

@api_router.put("/products/{product_id}", response_model=Product)
async def update_product(product_id: str, product_update: ProductUpdate):
    update_data = {k: v for k, v in product_update.dict().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    result = await db.products.update_one(
        {"id": product_id}, 
        {"$set": update_data}
    )
    
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    
    updated_product = await db.products.find_one({"id": product_id})
    return Product(**updated_product)

@api_router.delete("/products/{product_id}")
async def delete_product(product_id: str):
    result = await db.products.delete_one({"id": product_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"message": "Product deleted successfully"}

# Quantity management
@api_router.put("/products/{product_id}/quantity", response_model=Product)
async def update_quantity(product_id: str, quantity_update: QuantityUpdate):
    product = await db.products.find_one({"id": product_id})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    current_quantity = product["quantity"]
    
    if quantity_update.action == "reduce":
        new_quantity = max(0, current_quantity - quantity_update.amount)
    elif quantity_update.action == "add":
        new_quantity = current_quantity + quantity_update.amount
    else:
        raise HTTPException(status_code=400, detail="Invalid action. Use 'reduce' or 'add'")
    
    update_data = {
        "quantity": new_quantity,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.products.update_one(
        {"id": product_id},
        {"$set": update_data}
    )
    
    updated_product = await db.products.find_one({"id": product_id})
    return Product(**updated_product)

# QR Code scanning endpoint
@api_router.post("/scan-qr")
async def scan_qr_code(scan_request: QRScanRequest):
    product = await db.products.find_one({"qr_code": scan_request.qr_code})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found for this QR code")
    
    current_quantity = product["quantity"]
    new_quantity = max(0, current_quantity - scan_request.quantity_to_reduce)
    
    update_data = {
        "quantity": new_quantity,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }
    
    await db.products.update_one(
        {"qr_code": scan_request.qr_code},
        {"$set": update_data}
    )
    
    updated_product = await db.products.find_one({"qr_code": scan_request.qr_code})
    
    return {
        "message": f"Quantity reduced by {scan_request.quantity_to_reduce}",
        "product": Product(**updated_product),
        "low_stock_warning": new_quantity <= product.get("low_stock_threshold", 5)
    }

# Get low stock products
@api_router.get("/products/alerts/low-stock", response_model=List[Product])
async def get_low_stock_products():
    products = await db.products.find().to_list(1000)
    low_stock_products = []
    
    for product_data in products:
        product = Product(**product_data)
        if product.quantity <= product.low_stock_threshold:
            low_stock_products.append(product)
    
    return low_stock_products

# Initialize sample data
@api_router.post("/init-sample-data")
async def init_sample_data():
    # Check if products already exist
    existing_products = await db.products.count_documents({})
    if existing_products > 0:
        return {"message": "Sample data already exists"}
    
    sample_products = [
        {
            "name": "Coca Cola 330ml",
            "image_url": "https://images.unsplash.com/photo-1554866585-cd94860890b7?w=400&h=400&fit=crop",
            "price": 1.50,
            "category": "Beverages",
            "description": "Classic Coca Cola in 330ml can",
            "expiration_date": "2024-12-31",
            "quantity": 24,
            "low_stock_threshold": 5,
            "qr_code": "COC330ML001"
        },
        {
            "name": "Pepsi 500ml",
            "image_url": "https://images.unsplash.com/photo-1629203851122-3726ecdf080e?w=400&h=400&fit=crop",
            "price": 2.00,
            "category": "Beverages",
            "description": "Pepsi Cola in 500ml bottle",
            "expiration_date": "2024-11-30",
            "quantity": 18,
            "low_stock_threshold": 5,
            "qr_code": "PEP500ML002"
        },
        {
            "name": "Red Bull Energy Drink",
            "image_url": "https://images.unsplash.com/photo-1570831739435-6601aa3fa4fb?w=400&h=400&fit=crop",
            "price": 3.50,
            "category": "Energy Drinks",
            "description": "Red Bull Energy Drink 250ml",
            "expiration_date": "2025-06-30",
            "quantity": 8,
            "low_stock_threshold": 10,
            "qr_code": "RBE250ML003"
        },
        {
            "name": "Walker's Crisps",
            "image_url": "https://images.unsplash.com/photo-1566478989037-eec170784d0b?w=400&h=400&fit=crop",
            "price": 1.25,
            "category": "Snacks",
            "description": "Walker's Ready Salted Crisps 32.5g",
            "expiration_date": "2024-10-15",
            "quantity": 3,
            "low_stock_threshold": 5,
            "qr_code": "WAL325G004"
        },
        {
            "name": "Marlboro Gold",
            "image_url": "https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?w=400&h=400&fit=crop",
            "price": 12.50,
            "category": "Cigarettes",
            "description": "Marlboro Gold cigarettes pack of 20",
            "expiration_date": "2025-03-01",
            "quantity": 15,
            "low_stock_threshold": 8,
            "qr_code": "MAR20G005"
        },
        {
            "name": "Heineken Beer 6-pack",
            "image_url": "https://images.unsplash.com/photo-1608270586620-248524c67de9?w=400&h=400&fit=crop",
            "price": 8.99,
            "category": "Alcohol",
            "description": "Heineken Premium Lager Beer 6x330ml",
            "expiration_date": "2025-01-20",
            "quantity": 12,
            "low_stock_threshold": 6,
            "qr_code": "HEI6P006"
        }
    ]
    
    for product_data in sample_products:
        product = Product(**product_data)
        product_dict = prepare_for_mongo(product.dict())
        await db.products.insert_one(product_dict)
    
    return {"message": f"Created {len(sample_products)} sample products"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()