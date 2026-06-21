const SellCar = require('../models/SellCar');
const Purchase = require('../models/Purchase');
const User = require('../models/user');
const emailService = require('../services/emailService');

const getLoggedInUser = async (req) => {
    if (req.session.userEmail) {
        return {
            email: req.session.userEmail,
            fullname: req.session.userFullname || "CarHub customer"
        };
    }
    return User.findById(req.session.userId);
};

exports.sellCar = async (req, res) => {
    try {
        const { carName, brand, model, fuelType, bodyType, rate } = req.body;
        
        const documentPhotoPath = req.files['documentPhoto'] ? '/uploads/' + req.files['documentPhoto'][0].filename : '';
        const carPhotosPaths = req.files['carPhotos'] ? req.files['carPhotos'].map(file => '/uploads/' + file.filename) : [];

        const newSellCar = new SellCar({
            carName,
            brand,
            model,
            fuelType,
            bodyType,
            rate,
            documentPhoto: documentPhotoPath,
            carPhotos: carPhotosPaths,
            userId: req.session.userId
        });

        await newSellCar.save();
        console.log("Car listed for sale successfully:", carName);

        let emailResult = { sent: false };
        try {
            const user = await getLoggedInUser(req);
            if (user?.email) {
                emailResult = await emailService.sendCarListedEmail({ user, car: newSellCar });
            }
        } catch (emailError) {
            console.error("Car listing email notification failed:", emailError.message);
        }

        res.status(201).json({
            message: "Car listed successfully",
            emailSent: Boolean(emailResult?.sent),
            emailMessage: emailResult?.sent
                ? "Confirmation email sent."
                : "Car listed, but the confirmation email could not be sent."
        });
    } catch (err) {
        console.error('Error listing car:', err);
        res.status(500).json({ message: "Server Error" });
    }
};

exports.getCarsForSale = async (req, res) => {
    try {
        const { carName, company, budget, bodyType, fuelType } = req.query;
        const cars = await SellCar.find({
            carName,
            company,
            budget,
            bodyType,
            fuelType
        });
        res.json(cars);
    } catch (err) {
        console.error("Error fetching cars:", err);
        res.status(500).json({ error: "Server Error" });
    }
};

exports.buyCar = async (req, res) => {
    try {
        const carId = req.params.id;
        const { fullname, bankAccount, paymentMethod } = req.body;

        const car = await SellCar.findById(carId);
        if (!car) {
            return res.status(404).json({ error: "Car not found or already sold" });
        }

        const accountUser = await getLoggedInUser(req);
        if (!accountUser?.email) {
            return res.status(400).json({
                error: "No signup email was found for this account. Please log in again."
            });
        }

        const newPurchase = new Purchase({
            fullname,
            email: accountUser.email,
            bankAccount,
            paymentMethod,
            carDetails: car.toObject(),
            userId: req.session.userId
        });
        await newPurchase.save();

        await SellCar.markAsSold(carId);

        let emailResult = { sent: false };
        try {
            const emailRecipient = {
                email: accountUser.email,
                fullname: (typeof fullname === "string" && fullname.trim())
                    ? fullname.trim()
                    : accountUser?.fullname || "CarHub customer"
            };

            if (emailRecipient.email) {
                emailResult = await emailService.sendCarPurchasedEmail({
                    user: emailRecipient,
                    car: car.toObject(),
                    paymentMethod
                });
            }
        } catch (emailError) {
            console.error("Car purchase email notification failed:", emailError.message);
        }

        res.status(200).json({
            message: "Car purchased successfully!",
            emailSent: Boolean(emailResult?.sent),
            emailMessage: emailResult?.sent
                ? `Confirmation email sent to ${accountUser.email}.`
                : "Purchase completed, but the confirmation email could not be sent."
        });
    } catch (err) {
        console.error("Error buying car:", err);
        res.status(500).json({ error: "Server Error" });
    }
};
