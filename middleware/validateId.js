function validateId(req,res,next){
    const id = req.params.id;
    const idAsNum = Number(id)

    if(typeof idAsNum !== "number" || 
        !Number.isInteger(idAsNum) || 
         idAsNum < 1){
            return res.status(400).json({
                message: "Invalid product ID"
            })
    }

    req.productId = idAsNum;
    next()

}
module.exports = validateId