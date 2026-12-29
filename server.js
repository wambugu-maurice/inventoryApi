const express = require("express");
const database = require("./config/db");

const app = express();

// allows server to accept json
app.use(express.json());
const errorHandler = require("./middleware/errorHandler");
const validateId = require("./middleware/validateId");
const validateBody = require("./middleware/validateBody")


// combined filters,paginations,sort ... in one endpoint
app.get("/products",async(req,res,next)=>{
  try {
    const search = req.query.search;
    const category = req.query.category
    const sortBy = req.query.sortBy
    const order = (req.query.order).toUpperCase()
    const page = Number(req.query.page)
    const limit = Number(req.query.limit)

    let params = []
    let conditions = []

    let sql = "SELECT * FROM products";
    let direction = ["ASC","DESC"]

    const offset = (page - 1) * 10

    if(page !== undefined){
      if(typeof page !== "number" || page < 1 || !Number.isInteger(page)){
        const error = new Error("Page must be a valid positive number")
        error.statusCode = 400
        return next(error)
      }
    }

    if(search !== undefined){
      if(typeof search !== "string" || !search.trim()){
        const error = new Error("Invalid search value");
        error.statusCode = 400;
        return next(error)
      }
      conditions.push("name LIKE ?")
      params.push(`%${search}%`)
    }

    if(category !== undefined){
      if(typeof category !== "string" || !category.trim()){
        const error = new Error("Invalid category value")
        error.statusCode = 400;
        return next(error)
      }
      conditions.push(" AND category = ?")
      params.push(category)

    }
   
    if(sortBy !== undefined){
      if(typeof sortBy !== "string" || !sortBy.trim()){
        const error = new Error("Invalid sort by value")
        error.statusCode = 400;
        return next(error)
      }
      conditions.push("ORDER BY ?")
      params.push(sortBy)

    }

    if(order !== undefined){
      if(!direction.includes(order)){
        const error = new Error("Order must be either ASC OR DESC")
        error.statusCode = 400;
        return next(error)
      }
      
      if(typeof order !== "string" || !order.trim()){
        const error = new Error("Order must be either ASC OR DESC")
        error.statusCode = 400;
        return next(error)
      }

      conditions.push("?")
      params.push(order)
    }

    if(limit !== undefined){
      if(typeof limit !== "number" || limit < 1 || !Number.isInteger(limit)){
        const error = new Error("Limit must be a valid positive number")
        error.statusCode = 400;
        return next(error)
      }

      conditions.push("LIMIT ?")
      params.push(limit)
    }
    

    if(conditions.length > 0){
      sql += " WHERE " + conditions.join(" ")
    }

    params.push(offset)

    console.log(sql)
    console.log(params)

    const [result] = await database.query(sql,params)

    res.status(200).json(result)

    if(result.length === 0){
      res.status(200).json(result)
    }

  } catch (error) {
    return next(error)
    
  }
})

// add quantity by product id
app.patch("/products/:id/quantity",async(req,res,next)=>{
  try {

    const id = Number(req.params.id);
    const quantity = Number(req.body.quantity)

   

    let sql = "UPDATE products SET quantity = ? WHERE id = ?";

    if(typeof id !== "number" || id < 1 || !Number.isInteger(id)){
      const error = new Error("Product id must be a valid positive number");
      error.statusCode = 400;
      return next(error)
    }

     if(typeof quantity !== "number" || quantity < 1 || !Number.isInteger(quantity)){
      const error = new Error("Quantity must be a valid positive number");
      error.statusCode = 400;
      return next(error)
    }

    

    const [results] = await database.query(sql,[quantity,id])

    if(results.affectedRows === 0){
      return res.status(200).json({
        message: "Product not found"
      })
    }

    res.status(200).json(results)

    
  } catch (error) {
    return next(error)
    
  }
})

// get total no of products
app.get("/products/totalProducts",async(req,res,next)=>{
  try {
    const [results] = await database.query("SELECT COUNT(*) AS total FROM products");
    res.status(200).json(results)
    
  } catch (error) {
    return next(error)
    
  }
})

// most expensive product
app.get("/products/most-expensive",async(req,res,next)=>{
  try {
    const [result] = await database.query("SELECT * FROM products WHERE price = (SELECT MAX(price) AS highest FROM products)");

    res.status(200).json(result)
    
  } catch (error) {
    return next(error)
  }
})
// total revenue
app.get("/products/totalValue",async(req,res,next)=>{
  try {
    const [results] = await database.query("SELECT SUM(price) AS total FROM products");

    res.status(200).json(results)
    
  } catch (error) {
    return next(error)
    
  }
})

// low stock
app.get("/products/low-stock",async(req,res,next)=>{
  try {
    const [results] = await database.query("SELECT * FROM products WHERE quantity = 0")

    res.status(200).json(results)
    
  } catch (error) {
    return next(error)
    
  }
})

// get a threshold
app.get("/products/threshold",async(req,res,next)=>{
  try {
    const minStock = Number(req.query.minStock)
    const maxStock = Number(req.query.maxStock)

    if(typeof minStock !== "number" || minStock < 0 || !Number.isInteger(minStock)){
      const error = new Error("minStock must be a valid positive number")
      error.statusCode = 400;
      return next(error)
    }

    if(typeof maxStock !== "number" || maxStock < 1 || !Number.isInteger(maxStock)){
      const error = new Error("maxStock must be a valid positive number")
      error.statusCode = 400;
      return next(error)
    }

    let params = []
    let conditions = []

    let sql = "SELECT * FROM products"

    if(minStock){
      conditions.push("quantity > ?")
      params.push(minStock)
    }

    if(maxStock){
      conditions.push("quantity < ?")
      params.push(maxStock)
    }

    if(conditions.length > 0){
      sql += " WHERE " + conditions.join(" AND ")
    }
    
    console.log(sql)

    const [results] = await database.query(sql,params)

    res.status(200).json(results)
  } catch (error) {
    return next(error)
    
  }
})
// get by pagination
app.get("/products",async(req,res,next)=>{
  try {
    const page = Number(req.query.page) || 1;
    const limit = Number(req.query.limit) || 10;

    if(!Number.isInteger(page) || page < 1 || typeof page !== "number"){
      const error = new Error("Page number must be a valid positive number");
      error.statusCode = 400;
      return next(error)
    }

    if(!Number.isInteger(limit) || limit < 1 || typeof limit !== "number"){
      const error = new Error("Limit number must be a valid positive number");
      error.statusCode = 400;
      return next(error)
    }

    let offset = (page - 1) * limit
    let sql = "SELECT * FROM products  LIMIT ? OFFSET ?";

    const [results] = await database.query(sql,[limit,offset]);
    res.status(200).json(results)
    
  } catch (error) {
    return next(error)
  }
})
// fetch all products
app.get("/products", async (req, res,next) => {
  try {
    const sql = "SELECT * FROM products";
    const [results] = await database.query(sql);

    if (results.length === 0) {
      const error = new Error("No products available ");
      error.statusCode  = 404;
      return next(error)
    }

    res.status(200).json(results);
  } catch (error) {
    return next(error)
  }
});

// search endpoint
app.get("/products/search",async(req,res,next)=>{
  try {
    const search = req.query.search ?? {};
  
    let params = [];
    let conditions = [];
    let sql = "SELECT * FROM products"


    if(search){
      conditions.push("(name LIKE ? OR sku LIKE ? OR category LIKE ?)");
      params.push(`%${search}%`,`%${search}%`,`%${search}%`)
    }
   

    if(conditions.length > 0){
      sql += " WHERE " + conditions.join(" AND ")
    }

    const [result] = await database.query(sql,params)

    if(result.length === 0){
      return res.status(200).json(result)
    }
    res.status(200).json(result)
    
  } catch (error) {
    return next(error)
    
  }
})

// filter by category and price
app.get("/products/filter",async(req,res,next)=>{
  try {
    const category = req.query.category;
    const minPrice = Number(req.query.minPrice);
    const maxPrice = Number(req.query.maxPrice);

    let conditions = []
    let params = []
    let sql = "SELECT * FROM products"

    if(category){
      conditions.push(" category = ? ")
      params.push(category)
      
    }

    if(typeof maxPrice !== "number" || maxPrice < 1 ||
      !Number.isInteger(maxPrice)
    ){
      const error = new Error("maxPrice must be a valid positive number");
      error.statusCode = 400;
      return next(error)
    }

    if(typeof minPrice !== "number" || minPrice < 1 ||
      !Number.isInteger(minPrice)
    ){
      const error = new Error("minPrice must be a valid positive number");
      error.statusCode = 400;
      return next(error)
    }

    if(maxPrice || minPrice){
      conditions.push("price BETWEEN ? AND ? ORDER BY price ");
      params.push(minPrice,maxPrice)
    }

    if(conditions.length > 0){
      sql += " WHERE " + conditions.join(" AND ")
    }
    
    const[results] = await database.query(sql,params)
    res.status(200).json(results)
    
  } catch (error) {
    return next(error)  
  }
})

app.get("/products/sort",async(req,res,next)=>{
  try {
    const sortBy = req.query.sortBy ?? "name";
    const order = (req.query.order ?? "ASC").toUpperCase();

    let sortColumns = ["name","sku","category","price","quantity","createdAt"];
    let direction = ["ASC","DESC"]

    if(!sortColumns.includes(sortBy)){
      const error = new Error(`Invalid sortby ${sortBy}`);
      error.statusCode = 400;
      return next(error)
    }
    
    if(!direction.includes(order)){
      const error = new Error("Order must be ASC or DESC");
      error.statusCode = 400;
      return next(error)
    }

    let params = []
    let conditions = []

    if(sortBy){
      conditions.push(" ORDER BY ? ");
      params.push(sortBy)
    }

    if(order){
      conditions.push(" ? ")
      params.push(order)
    }

    let sql  = "SELECT * FROM products";

    if(conditions.length > 0){
     sql =  `SELECT * FROM products ORDER BY ${sortBy} ${order}`;
    }

    const[results] = await database.query(sql)

    console.log(sql)

    res.status(200).json(results)

  } catch (error) {
    return next(error)
  }
})

// fetch products by id
app.get("/products/:id",validateId, async (req, res,next) => {
  try {
    
    const [result] = await database.query(
      "SELECT * FROM products WHERE id = ?",
      [req.productId],
    );

    if (result.length === 0) {
      const error = new Error("No products found");
      error.statusCode = 404
      return next(error)
    }

    res.status(200).json(result);
  } catch (error) {
    return next(error)
  }
});

// add products
app.post("/products",validateBody, async (req, res,next) => {
  try {
    const body = req.body ?? {};
    // get column names supplied
    const fields = Object.keys(body)

    // get values from the fields
    const values = fields.map(index => body[index])
   const sqlPlaceholders = values.map(()=> "?").join(",");

   const sql = `INSERT INTO products (${fields.join(",")},createdAt) VALUES (${sqlPlaceholders},CURDATE())`
    const [results] = await database.query(sql,values);

    if (results.affectedRows === 0) {
      const error = new Error("Product insertion failed");
      error.statusCode = 400;
      return next(error)
    }

    const dbResults = {
      id: results.insertId,
      rows: results.affectedRows,
    };

    res.status(200).json(dbResults);

  } catch (error) {

    if (error.code === "ER_DUP_ENTRY") {
      const error = new Error("Possible duplicate")
      error.statusCode = 400;
      return next(error)
    }
    return next(error)
  }
});

// update a row with put by id
app.put("/products/:id",validateId,async(req,res,next)=>{
  try {
    const id = Number(req.params.id ?? 1); 
    const body = req.body ?? {};

    // get column names
    const fields = Object.keys(body);

    // get values
    const values = fields.map((value)=> body[value]);

    const dbColumns = ["name","sku","category","price","quantity"];
    const invalidColumn = fields.filter(field => !dbColumns.includes(field));

    if(invalidColumn.length > 0){
      const error = new Error("Invalid column name",invalidColumn)
      error.statusCode = 400;
      return next(error)
    }

    if(fields.length !== dbColumns.length){
      const error = new Error(`Please provide ${dbColumns.length} values to the endpoint`)
      error.statusCode = 400;
      return next(error)
    }

    if(fields.length === 0){
      const error = new Error("No values supplied")
      error.statusCode = 400
      return next(error)
    }

    const sqlClause = fields.map((key)=> `${key} = ?`).join(",");

    values.push(id)

    const sql = `UPDATE products SET ${sqlClause} WHERE id = ?`;

    const [result] = await database.query(sql,values);

    if(result.affectedRows === 0){
      const error = new Error("Update failed")
      error.statusCode = 400;
      return next(error)
    }

    res.status(200).json(result)

  } catch (error) {
    return next(error)
    
  }
})

// update a row with patch by id
app.patch("/products/:id",validateId,async(req,res,next)=>{
  try {
    const id = Number(req.params.id ?? 1);
    const body = req.body || {}

    // get supplied columns
    const fields = Object.keys(body);
    const values = fields.map((field)=> body[field]);

    const dbColumns = ["name","sku","category","price","quantity"];
    const invalidColumn = fields.filter((field)=> !dbColumns.includes(field))

    if(invalidColumn.length > 0){
      const error = new Error("Invalid field name" ,invalidColumn)
      error.statusCode = 400
      return next(error)
    }

    if(fields.length === 0){
      const error = new Error("Please provide at least one field")
      error.statusCode = 400;
      return next(error)
    }

    const updateField = fields.map((field)=> `${field} = ?`).join(",")


    // add id to the params
    values.push(id)

    const sql = `UPDATE products SET ${updateField} WHERE id = ?`;
    const [result] = await database.query(sql,values)

    if(result.affectedRows === 0){
      const error = new Error("Failed to update")
      error.statusCode = 400;
      return next(error)
    }

    res.status(200).json(result)  
  } catch (error) {
    return next(error)
    
  }
})

app.delete("/products/:id",validateId,async(req,res,next)=>{
  try {
    const id = Number(req.params.id ?? 1);

    const [result] = await database.query("DELETE FROM products WHERE id = ?",[id])

    if(result.affectedRows === 0){
      const error = new Error("Failed to delete product");
      error.statusCode = 400;
      return next(error)
    }
    
    res.status(200).json({
      message: "Product deleted"
    })

  } catch (error) {
    return next(error)
    
  }
})



app.use(errorHandler)
app.listen(5000, () => {
  console.log("listening at port 5000");
});
