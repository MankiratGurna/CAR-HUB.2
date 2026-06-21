jest.mock("../database/dbConnection", () => ({
  pool: {
    query: jest.fn(),
  },
}));

const { pool } = require("../database/dbConnection");
const SellCar = require("../models/SellCar");

const carRow = {
  id: 10,
  car_name: "Fortuner",
  brand: "Toyota",
  model: "2024",
  fuel_type: "Diesel",
  body_type: "SUV",
  rate: "3500000.00",
  document_photo: "/uploads/doc.pdf",
  car_photos: ["/uploads/car.jpg"],
  user_id: 4,
  is_sold: false,
  created_at: new Date("2026-05-21"),
};

describe("SellCar model", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("saves a car listing with uploaded file paths", async () => {
    pool.query.mockResolvedValueOnce({ rows: [carRow] });

    const car = new SellCar({
      carName: "Fortuner",
      brand: "Toyota",
      model: "2024",
      fuelType: "Diesel",
      bodyType: "SUV",
      rate: 3500000,
      documentPhoto: "/uploads/doc.pdf",
      carPhotos: ["/uploads/car.jpg"],
      userId: 4,
    });

    const savedCar = await car.save();

    expect(pool.query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO sell_cars"), [
      "Fortuner",
      "Toyota",
      "2024",
      "Diesel",
      "SUV",
      3500000,
      "/uploads/doc.pdf",
      ["/uploads/car.jpg"],
      4,
    ]);
    expect(savedCar.id).toBe(10);
    expect(savedCar.carPhotos).toEqual(["/uploads/car.jpg"]);
  });

  test("lists only unsold cars for stock page", async () => {
    pool.query.mockResolvedValueOnce({ rows: [carRow] });

    const cars = await SellCar.find({});

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("WHERE is_sold = FALSE"),
      []
    );
    expect(cars[0].isSold).toBe(false);
  });

  test("filters unsold cars by company from the database", async () => {
    pool.query.mockResolvedValueOnce({ rows: [carRow] });

    await SellCar.find({ company: "Mercedes-Benz" });

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("COALESCE(brand"),
      ["mercedesbenz", "%mercedesbenz%"]
    );
  });

  test("filters unsold cars by a normalized partial car name", async () => {
    pool.query.mockResolvedValueOnce({ rows: [carRow] });

    await SellCar.find({ carName: "  Mustang " });

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringContaining("REGEXP_REPLACE(LOWER(car_name)"),
      ["%mustang%"]
    );
    expect(pool.query.mock.calls[0][0]).toContain("LIKE $1");
  });

  test("combines budget, body type, and fuel type filters in the database query", async () => {
    pool.query.mockResolvedValueOnce({ rows: [carRow] });

    await SellCar.find({
      budget: "10-30L",
      bodyType: "SUV",
      fuelType: "Diesel",
    });

    expect(pool.query).toHaveBeenCalledWith(
      expect.stringMatching(/body_type[\s\S]*fuel_type[\s\S]*rate >=[\s\S]*rate <=/),
      ["SUV", "Diesel", 1000000, 3000000]
    );
  });

  test("keeps purchased car in sell_cars by marking it sold", async () => {
    pool.query.mockResolvedValueOnce({ rows: [] });

    await SellCar.markAsSold(10);

    expect(pool.query).toHaveBeenCalledWith("UPDATE sell_cars SET is_sold = TRUE WHERE id = $1", [10]);
  });
});
