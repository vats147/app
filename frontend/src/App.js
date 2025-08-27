import React, { useState, useEffect } from "react";
import "./App.css";
import axios from "axios";
import { Toaster } from "./components/ui/sonner";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./components/ui/card";
import { Button } from "./components/ui/button";
import { Input } from "./components/ui/input";
import { Label } from "./components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/ui/select";
import { Textarea } from "./components/ui/textarea";
import { Badge } from "./components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./components/ui/tabs";
import { AlertTriangle, Package, Plus, Scan, Search, ShoppingCart, Store, AlertCircle, Calendar, DollarSign } from "lucide-react";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function App() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [lowStockProducts, setLowStockProducts] = useState([]);
  
  const [newProduct, setNewProduct] = useState({
    name: "",
    image_url: "",
    price: "",
    category: "",
    description: "",
    expiration_date: "",
    quantity: "",
    low_stock_threshold: 5,
    qr_code: ""
  });

  const [qrScanForm, setQrScanForm] = useState({
    qr_code: "",
    quantity_to_reduce: 1
  });

  const categories = ["Beverages", "Snacks", "Alcohol", "Cigarettes", "Energy Drinks", "Food", "Other"];

  useEffect(() => {
    initializeData();
  }, []);

  const initializeData = async () => {
    try {
      // Initialize sample data first
      await axios.post(`${API}/init-sample-data`);
      
      // Then fetch all products
      await fetchProducts();
      await fetchLowStockProducts();
      
      toast.success("Inventory system initialized!");
    } catch (error) {
      console.error("Error initializing data:", error);
      toast.error("Failed to initialize inventory system");
    } finally {
      setLoading(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await axios.get(`${API}/products`);
      setProducts(response.data);
    } catch (error) {
      console.error("Error fetching products:", error);
      toast.error("Failed to fetch products");
    }
  };

  const fetchLowStockProducts = async () => {
    try {
      const response = await axios.get(`${API}/products/alerts/low-stock`);
      setLowStockProducts(response.data);
    } catch (error) {
      console.error("Error fetching low stock products:", error);
    }
  };

  const handleAddProduct = async () => {
    try {
      const productData = {
        ...newProduct,
        price: parseFloat(newProduct.price),
        quantity: parseInt(newProduct.quantity),
        low_stock_threshold: parseInt(newProduct.low_stock_threshold)
      };
      
      await axios.post(`${API}/products`, productData);
      
      toast.success("Product added successfully!");
      setShowAddProduct(false);
      setNewProduct({
        name: "",
        image_url: "",
        price: "",
        category: "",
        description: "",
        expiration_date: "",
        quantity: "",
        low_stock_threshold: 5,
        qr_code: ""
      });
      
      await fetchProducts();
      await fetchLowStockProducts();
    } catch (error) {
      console.error("Error adding product:", error);
      toast.error("Failed to add product");
    }
  };

  const handleQRScan = async () => {
    try {
      const response = await axios.post(`${API}/scan-qr`, {
        qr_code: qrScanForm.qr_code,
        quantity_to_reduce: qrScanForm.quantity_to_reduce
      });
      
      const { message, product, low_stock_warning } = response.data;
      
      toast.success(message);
      
      if (low_stock_warning) {
        toast.warning(`Low stock alert: ${product.name} has only ${product.quantity} units left!`);
      }
      
      setQrScanForm({ qr_code: "", quantity_to_reduce: 1 });
      setShowQRScanner(false);
      
      await fetchProducts();
      await fetchLowStockProducts();
    } catch (error) {
      console.error("Error scanning QR code:", error);
      toast.error("QR code not found or scan failed");
    }
  };

  const updateQuantity = async (productId, action, amount) => {
    try {
      await axios.put(`${API}/products/${productId}/quantity`, {
        action,
        amount
      });
      
      toast.success(`Quantity ${action === 'add' ? 'added' : 'reduced'} successfully!`);
      await fetchProducts();
      await fetchLowStockProducts();
    } catch (error) {
      console.error("Error updating quantity:", error);
      toast.error("Failed to update quantity");
    }
  };

  const filteredProducts = products.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         product.category.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = !selectedCategory || selectedCategory === 'all' || product.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const getTotalValue = () => {
    return products.reduce((total, product) => total + (product.price * product.quantity), 0).toFixed(2);
  };

  const getStockStatus = (product) => {
    if (product.quantity === 0) return { status: "Out of Stock", color: "bg-red-500" };
    if (product.quantity <= product.low_stock_threshold) return { status: "Low Stock", color: "bg-amber-500" };
    return { status: "In Stock", color: "bg-emerald-500" };
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-orange-500 mx-auto mb-4"></div>
          <p className="text-slate-600">Loading inventory system...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-orange-50 to-slate-100">
      <Toaster />
      
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-orange-200 sticky top-0 z-40">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="bg-gradient-to-r from-orange-500 to-amber-500 p-2 rounded-xl">
                <Store className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-slate-800">Off-License Inventory</h1>
                <p className="text-slate-600 text-sm">Smart inventory management system</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-3">
              <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 border-emerald-200">
                Total Value: £{getTotalValue()}
              </Badge>
              
              {lowStockProducts.length > 0 && (
                <Badge variant="destructive" className="bg-red-100 text-red-800 border-red-200">
                  <AlertTriangle className="w-3 h-3 mr-1" />
                  {lowStockProducts.length} Low Stock
                </Badge>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-6 py-8">
        <Tabs defaultValue="inventory" className="w-full">
          <TabsList className="grid w-full grid-cols-3 mb-8">
            <TabsTrigger value="inventory" className="flex items-center space-x-2">
              <Package className="w-4 h-4" />
              <span>Inventory</span>
            </TabsTrigger>
            <TabsTrigger value="scanner" className="flex items-center space-x-2">
              <Scan className="w-4 h-4" />
              <span>QR Scanner</span>
            </TabsTrigger>
            <TabsTrigger value="alerts" className="flex items-center space-x-2">
              <AlertCircle className="w-4 h-4" />
              <span>Alerts ({lowStockProducts.length})</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="inventory" className="space-y-6">
            {/* Controls */}
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between">
              <div className="flex flex-col sm:flex-row gap-3 flex-1">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 h-4 w-4" />
                  <Input
                    placeholder="Search products..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10 border-slate-300 focus:border-orange-400"
                  />
                </div>
                
                <Select value={selectedCategory || undefined} onValueChange={(value) => setSelectedCategory(value || "")}>
                  <SelectTrigger className="w-[180px] border-slate-300">
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Categories</SelectItem>
                    {categories.map(category => (
                      <SelectItem key={category} value={category}>{category}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Dialog open={showAddProduct} onOpenChange={setShowAddProduct}>
                <DialogTrigger asChild>
                  <Button className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white shadow-lg">
                    <Plus className="w-4 h-4 mr-2" />
                    Add Product
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-w-md">
                  <DialogHeader>
                    <DialogTitle>Add New Product</DialogTitle>
                    <DialogDescription>Enter product details for your inventory</DialogDescription>
                  </DialogHeader>
                  
                  <div className="grid gap-4 py-4">
                    <div className="grid gap-2">
                      <Label htmlFor="name">Product Name</Label>
                      <Input
                        id="name"
                        value={newProduct.name}
                        onChange={(e) => setNewProduct({...newProduct, name: e.target.value})}
                        placeholder="Enter product name"
                      />
                    </div>
                    
                    <div className="grid gap-2">
                      <Label htmlFor="image_url">Image URL</Label>
                      <Input
                        id="image_url"
                        value={newProduct.image_url}
                        onChange={(e) => setNewProduct({...newProduct, image_url: e.target.value})}
                        placeholder="Enter image URL"
                      />
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2">
                      <div className="grid gap-2">
                        <Label htmlFor="price">Price (£)</Label>
                        <Input
                          id="price"
                          type="number"
                          step="0.01"
                          value={newProduct.price}
                          onChange={(e) => setNewProduct({...newProduct, price: e.target.value})}
                          placeholder="0.00"
                        />
                      </div>
                      
                      <div className="grid gap-2">
                        <Label htmlFor="quantity">Quantity</Label>
                        <Input
                          id="quantity"
                          type="number"
                          value={newProduct.quantity}
                          onChange={(e) => setNewProduct({...newProduct, quantity: e.target.value})}
                          placeholder="0"
                        />
                      </div>
                    </div>
                    
                    <div className="grid gap-2">
                      <Label htmlFor="category">Category</Label>
                      <Select 
                        value={newProduct.category || undefined}
                        onValueChange={(value) => setNewProduct({...newProduct, category: value})}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          {categories.map(category => (
                            <SelectItem key={category} value={category}>{category}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    
                    <div className="grid gap-2">
                      <Label htmlFor="qr_code">QR Code</Label>
                      <Input
                        id="qr_code"
                        value={newProduct.qr_code}
                        onChange={(e) => setNewProduct({...newProduct, qr_code: e.target.value})}
                        placeholder="Enter QR code"
                      />
                    </div>
                    
                    <div className="grid gap-2">
                      <Label htmlFor="expiration_date">Expiration Date</Label>
                      <Input
                        id="expiration_date"
                        type="date"
                        value={newProduct.expiration_date}
                        onChange={(e) => setNewProduct({...newProduct, expiration_date: e.target.value})}
                      />
                    </div>
                    
                    <div className="grid gap-2">
                      <Label htmlFor="description">Description</Label>
                      <Textarea
                        id="description"
                        value={newProduct.description}
                        onChange={(e) => setNewProduct({...newProduct, description: e.target.value})}
                        placeholder="Product description"
                      />
                    </div>
                  </div>
                  
                  <Button 
                    onClick={handleAddProduct}
                    className="w-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600"
                  >
                    Add Product
                  </Button>
                </DialogContent>
              </Dialog>
            </div>

            {/* Products Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {filteredProducts.map((product) => {
                const stockInfo = getStockStatus(product);
                return (
                  <Card key={product.id} className="group hover:shadow-xl transition-all duration-300 border-slate-200 hover:border-orange-300 bg-white/80 backdrop-blur-sm">
                    <CardHeader className="pb-3">
                      <div className="aspect-square w-full mb-3 overflow-hidden rounded-lg bg-slate-100">
                        {product.image_url ? (
                          <img 
                            src={product.image_url} 
                            alt={product.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            onError={(e) => {
                              e.target.src = "https://images.unsplash.com/photo-1586880244406-556ebe35f282?w=400&h=400&fit=crop";
                            }}
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Package className="w-12 h-12 text-slate-400" />
                          </div>
                        )}
                      </div>
                      
                      <div className="flex justify-between items-start">
                        <div>
                          <CardTitle className="text-lg font-semibold text-slate-800 line-clamp-1">{product.name}</CardTitle>
                          <Badge variant="secondary" className="mt-1 text-xs">
                            {product.category}
                          </Badge>
                        </div>
                        <div className={`px-2 py-1 rounded-full ${stockInfo.color} text-white text-xs font-medium`}>
                          {product.quantity}
                        </div>
                      </div>
                    </CardHeader>
                    
                    <CardContent className="space-y-4">
                      <div className="space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-slate-600">Price:</span>
                          <span className="font-semibold text-slate-800">£{product.price.toFixed(2)}</span>
                        </div>
                        
                        <div className="flex justify-between items-center">
                          <span className="text-sm text-slate-600">Status:</span>
                          <Badge 
                            variant={stockInfo.status === 'In Stock' ? 'default' : 'destructive'}
                            className={stockInfo.status === 'In Stock' ? 'bg-emerald-100 text-emerald-800 border-emerald-200' : ''}
                          >
                            {stockInfo.status}
                          </Badge>
                        </div>
                        
                        {product.expiration_date && (
                          <div className="flex justify-between items-center">
                            <span className="text-sm text-slate-600">Expires:</span>
                            <span className="text-xs text-slate-600">{new Date(product.expiration_date).toLocaleDateString()}</span>
                          </div>
                        )}
                      </div>
                      
                      <div className="flex space-x-2">
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => updateQuantity(product.id, 'reduce', 1)}
                          disabled={product.quantity === 0}
                          className="flex-1"
                        >
                          -1
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => updateQuantity(product.id, 'add', 1)}
                          className="flex-1"
                        >
                          +1
                        </Button>
                      </div>
                      
                      {product.description && (
                        <p className="text-xs text-slate-600 line-clamp-2">{product.description}</p>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {filteredProducts.length === 0 && (
              <div className="text-center py-12">
                <Package className="w-16 h-16 text-slate-400 mx-auto mb-4" />
                <h3 className="text-xl font-semibold text-slate-600 mb-2">No products found</h3>
                <p className="text-slate-500">Try adjusting your search or add some products</p>
              </div>
            )}
          </TabsContent>

          <TabsContent value="scanner" className="space-y-6">
            <Card className="max-w-md mx-auto">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Scan className="w-5 h-5" />
                  <span>QR Code Scanner</span>
                </CardTitle>
                <CardDescription>Scan product QR codes to reduce inventory</CardDescription>
              </CardHeader>
              
              <CardContent className="space-y-4">
                <div className="grid gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="qr_code_input">QR Code</Label>
                    <Input
                      id="qr_code_input"
                      value={qrScanForm.qr_code}
                      onChange={(e) => setQrScanForm({...qrScanForm, qr_code: e.target.value})}
                      placeholder="Enter or scan QR code"
                      className="font-mono"
                    />
                  </div>
                  
                  <div className="grid gap-2">
                    <Label htmlFor="quantity_reduce">Quantity to Reduce</Label>
                    <Input
                      id="quantity_reduce"
                      type="number"
                      min="1"
                      value={qrScanForm.quantity_to_reduce}
                      onChange={(e) => setQrScanForm({...qrScanForm, quantity_to_reduce: parseInt(e.target.value) || 1})}
                    />
                  </div>
                  
                  <Button 
                    onClick={handleQRScan}
                    disabled={!qrScanForm.qr_code}
                    className="w-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600"
                  >
                    <Scan className="w-4 h-4 mr-2" />
                    Process Scan
                  </Button>
                </div>
                
                <div className="bg-slate-50 p-4 rounded-lg">
                  <h4 className="font-semibold mb-2">Sample QR Codes:</h4>
                  <div className="space-y-1 text-sm text-slate-600">
                    <p><code>COC330ML001</code> - Coca Cola 330ml</p>
                    <p><code>PEP500ML002</code> - Pepsi 500ml</p>
                    <p><code>RBE250ML003</code> - Red Bull Energy</p>
                    <p><code>WAL325G004</code> - Walker's Crisps</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="alerts" className="space-y-6">
            {lowStockProducts.length > 0 ? (
              <div className="grid gap-4">
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <div className="flex items-center space-x-2">
                    <AlertTriangle className="w-5 h-5 text-red-600" />
                    <h3 className="font-semibold text-red-800">Low Stock Alert</h3>
                  </div>
                  <p className="text-red-700 mt-1">The following products need restocking:</p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {lowStockProducts.map((product) => (
                    <Card key={product.id} className="border-red-200 bg-red-50/50">
                      <CardHeader className="pb-3">
                        <div className="flex justify-between items-start">
                          <div>
                            <CardTitle className="text-lg text-red-800">{product.name}</CardTitle>
                            <Badge variant="destructive" className="mt-1">
                              {product.category}
                            </Badge>
                          </div>
                          <div className="bg-red-500 text-white px-3 py-1 rounded-full text-sm font-semibold">
                            {product.quantity} left
                          </div>
                        </div>
                      </CardHeader>
                      
                      <CardContent>
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span className="text-sm text-slate-600">Price:</span>
                            <span className="font-semibold">£{product.price.toFixed(2)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-slate-600">Threshold:</span>
                            <span className="text-sm">{product.low_stock_threshold} units</span>
                          </div>
                          {product.qr_code && (
                            <div className="flex justify-between">
                              <span className="text-sm text-slate-600">QR Code:</span>
                              <code className="text-sm bg-white px-2 py-1 rounded">{product.qr_code}</code>
                            </div>
                          )}
                        </div>
                        
                        <Button 
                          className="w-full mt-4 bg-gradient-to-r from-emerald-500 to-green-500 hover:from-emerald-600 hover:to-green-600"
                          onClick={() => updateQuantity(product.id, 'add', 10)}
                        >
                          <Plus className="w-4 h-4 mr-2" />
                          Restock (+10)
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center py-12">
                <div className="bg-emerald-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Package className="w-8 h-8 text-emerald-600" />
                </div>
                <h3 className="text-xl font-semibold text-slate-800 mb-2">All Stock Levels Good</h3>
                <p className="text-slate-600">No products are currently running low on stock</p>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

export default App;