import requests
import sys
import json
from datetime import datetime

class InventoryAPITester:
    def __init__(self, base_url="https://smart-inventory-46.preview.emergentagent.com/api"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0
        self.created_product_id = None

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if isinstance(response_data, dict) and len(str(response_data)) < 500:
                        print(f"   Response: {response_data}")
                    elif isinstance(response_data, list):
                        print(f"   Response: List with {len(response_data)} items")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_data = response.json()
                    print(f"   Error: {error_data}")
                except:
                    print(f"   Error: {response.text}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test root API endpoint"""
        return self.run_test("Root API Endpoint", "GET", "", 200)

    def test_init_sample_data(self):
        """Test initializing sample data"""
        return self.run_test("Initialize Sample Data", "POST", "init-sample-data", 200)

    def test_get_all_products(self):
        """Test fetching all products"""
        success, response = self.run_test("Get All Products", "GET", "products", 200)
        if success and isinstance(response, list):
            print(f"   Found {len(response)} products")
            if len(response) > 0:
                print(f"   Sample product: {response[0].get('name', 'Unknown')}")
        return success, response

    def test_create_product(self):
        """Test creating a new product"""
        test_product = {
            "name": "Test Product",
            "image_url": "https://images.unsplash.com/photo-1586880244406-556ebe35f282?w=400&h=400&fit=crop",
            "price": 5.99,
            "category": "Other",
            "description": "Test product for API testing",
            "expiration_date": "2024-12-31",
            "quantity": 20,
            "low_stock_threshold": 5,
            "qr_code": "TEST001"
        }
        
        success, response = self.run_test("Create Product", "POST", "products", 200, data=test_product)
        if success and 'id' in response:
            self.created_product_id = response['id']
            print(f"   Created product ID: {self.created_product_id}")
        return success, response

    def test_get_single_product(self):
        """Test getting a single product by ID"""
        if not self.created_product_id:
            print("❌ Skipping - No product ID available")
            return False, {}
        
        return self.run_test("Get Single Product", "GET", f"products/{self.created_product_id}", 200)

    def test_update_quantity_reduce(self):
        """Test reducing product quantity"""
        if not self.created_product_id:
            print("❌ Skipping - No product ID available")
            return False, {}
        
        quantity_update = {
            "action": "reduce",
            "amount": 5
        }
        
        return self.run_test("Reduce Quantity", "PUT", f"products/{self.created_product_id}/quantity", 200, data=quantity_update)

    def test_update_quantity_add(self):
        """Test adding product quantity"""
        if not self.created_product_id:
            print("❌ Skipping - No product ID available")
            return False, {}
        
        quantity_update = {
            "action": "add",
            "amount": 10
        }
        
        return self.run_test("Add Quantity", "PUT", f"products/{self.created_product_id}/quantity", 200, data=quantity_update)

    def test_qr_scan_coca_cola(self):
        """Test QR scanning with Coca Cola sample code"""
        scan_request = {
            "qr_code": "COC330ML001",
            "quantity_to_reduce": 1
        }
        
        return self.run_test("QR Scan - Coca Cola", "POST", "scan-qr", 200, data=scan_request)

    def test_qr_scan_bulk_pepsi(self):
        """Test bulk QR scanning with Pepsi sample code"""
        scan_request = {
            "qr_code": "PEP500ML002",
            "quantity_to_reduce": 3
        }
        
        return self.run_test("QR Scan Bulk - Pepsi", "POST", "scan-qr", 200, data=scan_request)

    def test_qr_scan_invalid_code(self):
        """Test QR scanning with invalid code"""
        scan_request = {
            "qr_code": "INVALID001",
            "quantity_to_reduce": 1
        }
        
        return self.run_test("QR Scan - Invalid Code", "POST", "scan-qr", 404, data=scan_request)

    def test_get_low_stock_products(self):
        """Test getting low stock products"""
        success, response = self.run_test("Get Low Stock Products", "GET", "products/alerts/low-stock", 200)
        if success and isinstance(response, list):
            print(f"   Found {len(response)} low stock products")
            for product in response:
                print(f"   - {product.get('name', 'Unknown')}: {product.get('quantity', 0)} units")
        return success, response

    def test_delete_created_product(self):
        """Test deleting the created test product"""
        if not self.created_product_id:
            print("❌ Skipping - No product ID available")
            return False, {}
        
        return self.run_test("Delete Test Product", "DELETE", f"products/{self.created_product_id}", 200)

def main():
    print("🚀 Starting Off-License Inventory Management System API Tests")
    print("=" * 60)
    
    tester = InventoryAPITester()
    
    # Test sequence
    test_functions = [
        tester.test_root_endpoint,
        tester.test_init_sample_data,
        tester.test_get_all_products,
        tester.test_create_product,
        tester.test_get_single_product,
        tester.test_update_quantity_reduce,
        tester.test_update_quantity_add,
        tester.test_qr_scan_coca_cola,
        tester.test_qr_scan_bulk_pepsi,
        tester.test_qr_scan_invalid_code,
        tester.test_get_low_stock_products,
        tester.test_delete_created_product
    ]
    
    # Run all tests
    for test_func in test_functions:
        try:
            test_func()
        except Exception as e:
            print(f"❌ Test failed with exception: {str(e)}")
    
    # Print final results
    print("\n" + "=" * 60)
    print(f"📊 FINAL RESULTS: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed! Backend API is working correctly.")
        return 0
    else:
        print(f"⚠️  {tester.tests_run - tester.tests_passed} tests failed. Check the issues above.")
        return 1

if __name__ == "__main__":
    sys.exit(main())