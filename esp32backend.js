const express = require("express")

const app = express()

app.use(express.json()); 

app.post(("/api/scale-data"),(req,res)=>{
    try{

        console.log("Data recieved",req.body)

    } catch(err){
        res.status(201).send("Server error occured")
        console.error(err)
    }
})

app.get("/api/scale-data",(req,res)=>{
    res.send("/api/scale-data")
})

app.listen(3000,()=>{
    console.log("Waiting for esp32 data on port 3000")
})