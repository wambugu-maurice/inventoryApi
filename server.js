const express = require("express");
const database = require("./config/db");

const app = express();

// allows server to accept json
app.use(express.json());
const errorHandler = require("./middleware/errorHandler");
const validateId = require("./middleware/validateId");
const validateBody = require("./middleware/validateBody")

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
