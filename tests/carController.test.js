const mockSavePurchase = jest.fn();
const mockSaveCar = jest.fn();
const mockFind = jest.fn();
const mockFindById = jest.fn();
const mockMarkAsSold = jest.fn();
const mockFindUserById = jest.fn();
const mockSendCarListedEmail = jest.fn();
const mockSendCarPurchasedEmail = jest.fn();

jest.mock("../models/SellCar", () => {
  const SellCar = jest.fn().mockImplementation((data) => ({
    ...data,
    save: mockSaveCar,
  }));
  SellCar.find = mockFind;
  SellCar.findById = mockFindById;
  SellCar.markAsSold = mockMarkAsSold;
  return SellCar;
});

jest.mock("../models/Purchase", () =>
  jest.fn().mockImplementation((data) => ({
    ...data,
    save: mockSavePurchase,
  }))
);

jest.mock("../models/user", () => ({
  findById: mockFindUserById,
}));

jest.mock("../services/emailService", () => ({
  sendCarListedEmail: mockSendCarListedEmail,
  sendCarPurchasedEmail: mockSendCarPurchasedEmail,
}));

const SellCar = require("../models/SellCar");
const Purchase = require("../models/Purchase");
const carController = require("../controller/carController");

const createResponse = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe("carController.sellCar", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("lists a car and emails the logged-in account", async () => {
    mockSaveCar.mockResolvedValueOnce();
    mockFindUserById.mockResolvedValueOnce({
      fullname: "Jack",
      email: "jack@example.com",
    });
    mockSendCarListedEmail.mockResolvedValueOnce({ sent: true });

    const req = {
      body: {
        carName: "Mustang",
        brand: "Ford",
        model: "2025",
        fuelType: "Petrol",
        bodyType: "Coupe",
        rate: 7500000,
      },
      files: {
        documentPhoto: [{ filename: "mustang-document.pdf" }],
        carPhotos: [{ filename: "mustang.jpg" }],
      },
      session: { userId: 7 },
    };
    const res = createResponse();

    await carController.sellCar(req, res);

    expect(SellCar).toHaveBeenCalledWith({
      carName: "Mustang",
      brand: "Ford",
      model: "2025",
      fuelType: "Petrol",
      bodyType: "Coupe",
      rate: 7500000,
      documentPhoto: "/uploads/mustang-document.pdf",
      carPhotos: ["/uploads/mustang.jpg"],
      userId: 7,
    });
    expect(mockSendCarListedEmail).toHaveBeenCalledWith({
      user: {
        fullname: "Jack",
        email: "jack@example.com",
      },
      car: expect.objectContaining({
        carName: "Mustang",
        brand: "Ford",
      }),
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      message: "Car listed successfully",
      emailSent: true,
      emailMessage: "Confirmation email sent.",
    });
  });
});

describe("carController.buyCar", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("saves purchase and marks car as sold without deleting sell_cars record", async () => {
    const car = {
      id: 12,
      carName: "Thar",
      toObject: jest.fn().mockReturnValue({ id: 12, carName: "Thar" }),
    };
    mockFindById.mockResolvedValueOnce(car);
    mockSavePurchase.mockResolvedValueOnce();
    mockMarkAsSold.mockResolvedValueOnce();
    mockFindUserById.mockResolvedValueOnce({
      fullname: "Jack",
      email: "account@example.com",
    });
    mockSendCarPurchasedEmail.mockResolvedValueOnce({ sent: true });

    const req = {
      params: { id: "12" },
      body: {
        fullname: "Jack",
        bankAccount: "123456789",
        paymentMethod: "card",
      },
      session: { userId: 7 },
    };
    const res = createResponse();

    await carController.buyCar(req, res);

    expect(mockFindById).toHaveBeenCalledWith("12");
    expect(Purchase).toHaveBeenCalledWith({
      fullname: "Jack",
      email: "account@example.com",
      bankAccount: "123456789",
      paymentMethod: "card",
      carDetails: { id: 12, carName: "Thar" },
      userId: 7,
    });
    expect(mockSavePurchase).toHaveBeenCalled();
    expect(mockMarkAsSold).toHaveBeenCalledWith("12");
    expect(mockSendCarPurchasedEmail).toHaveBeenCalledWith({
      user: {
        fullname: "Jack",
        email: "account@example.com",
      },
      car: { id: 12, carName: "Thar" },
      paymentMethod: "card",
    });
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      message: "Car purchased successfully!",
      emailSent: true,
      emailMessage: "Confirmation email sent to account@example.com.",
    });
  });

  test("returns 404 when car is not found", async () => {
    mockFindById.mockResolvedValueOnce(null);

    const req = {
      params: { id: "999" },
      body: {},
      session: { userId: 7 },
    };
    const res = createResponse();

    await carController.buyCar(req, res);

    expect(mockSavePurchase).not.toHaveBeenCalled();
    expect(mockMarkAsSold).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "Car not found or already sold" });
  });
});

describe("carController.getCarsForSale", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("passes all selected filters to the database model", async () => {
    mockFind.mockResolvedValueOnce([{ id: 12, carName: "Honda City" }]);
    const req = {
      query: {
        carName: "Honda City",
        company: "Honda",
        budget: "10-30L",
        bodyType: "Sedan",
        fuelType: "Petrol",
      },
    };
    const res = createResponse();

    await carController.getCarsForSale(req, res);

    expect(mockFind).toHaveBeenCalledWith({
      carName: "Honda City",
      company: "Honda",
      budget: "10-30L",
      bodyType: "Sedan",
      fuelType: "Petrol",
    });
    expect(res.json).toHaveBeenCalledWith([{ id: 12, carName: "Honda City" }]);
  });
});
