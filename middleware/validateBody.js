function validateBody(req,res,next){
    const body = req.body ?? {};

    // get column names supplied
    const fields = Object.keys(body)
    // get values from the fields
     const values = fields.map(index => body[index])

     const dbColumns = ["name","sku","category","price","quantity"];
    const invalidColumn = fields.filter( field => !dbColumns.includes(field))

    if(invalidColumn.length > 0){
      const error = new Error(`Invalid column name: ${invalidColumn.join(",")}`)
      error.statusCode = 400
        return next(error)
    }

    if(fields.length !== dbColumns.length){
      const error = new Error(`No of columns/values must be ${dbColumns.length}`)
      error.statusCode = 400
      return next(error)
    }

    if(fields.length === 0){
      const error = new Error("No supplied fields");
      error.statusCode = 400
      return next(error)
    }

    next()
}
module.exports = validateBody