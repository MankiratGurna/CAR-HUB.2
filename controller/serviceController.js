const ServiceBooking = require('../models/ServiceBooking');
const User = require('../models/user');
const emailService = require('../services/emailService');

exports.bookService = async (req, res) => {
    try {
        const { serviceType, date, location, washType } = req.body;
        const newBooking = new ServiceBooking({
            serviceType,
            date,
            location,
            washType,
            userId: req.session.userId
        });
        await newBooking.save();
        console.log("Service booked successfully:", serviceType);

        let emailResult = { sent: false };
        try {
            const user = req.session.userEmail
                ? {
                    email: req.session.userEmail,
                    fullname: req.session.userFullname || "CarHub customer"
                }
                : await User.findById(req.session.userId);

            if (user?.email) {
                emailResult = await emailService.sendServiceBookedEmail({
                    user,
                    booking: newBooking
                });
            }
        } catch (emailError) {
            console.error("Service booking email notification failed:", emailError.message);
        }

        res.status(201).json({
            message: "Service booked successfully",
            emailSent: Boolean(emailResult?.sent),
            emailMessage: emailResult?.sent
                ? "Confirmation email sent."
                : "Service booked, but the confirmation email could not be sent."
        });
    } catch (err) {
        console.error('Error during service booking:', err);
        res.status(500).json({ message: "Server Error" });
    }
};
