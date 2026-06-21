const mockSaveBooking = jest.fn();
const mockFindUserById = jest.fn();
const mockSendServiceBookedEmail = jest.fn();

jest.mock("../models/ServiceBooking", () =>
  jest.fn().mockImplementation((data) => ({
    ...data,
    save: mockSaveBooking,
  }))
);

jest.mock("../models/user", () => ({
  findById: mockFindUserById,
}));

jest.mock("../services/emailService", () => ({
  sendServiceBookedEmail: mockSendServiceBookedEmail,
}));

const ServiceBooking = require("../models/ServiceBooking");
const serviceController = require("../controller/serviceController");

const createResponse = () => {
  const res = {};
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res;
};

describe("serviceController.bookService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test.each([
    {
      serviceType: "Washing",
      location: "Chandigarh",
      washType: "Both",
    },
    {
      serviceType: "Servicing",
      location: undefined,
      washType: undefined,
    },
    {
      serviceType: "Modification",
      location: undefined,
      washType: undefined,
    },
  ])("saves and emails a $serviceType booking", async ({ serviceType, location, washType }) => {
    mockSaveBooking.mockResolvedValueOnce();
    mockFindUserById.mockResolvedValueOnce({
      fullname: "Jack",
      email: "jack@example.com",
    });
    mockSendServiceBookedEmail.mockResolvedValueOnce({ sent: true });

    const req = {
      body: {
        serviceType,
        date: "2026-06-30",
        location,
        washType,
      },
      session: { userId: 7 },
    };
    const res = createResponse();

    await serviceController.bookService(req, res);

    expect(ServiceBooking).toHaveBeenCalledWith({
      serviceType,
      date: "2026-06-30",
      location,
      washType,
      userId: 7,
    });
    expect(mockSendServiceBookedEmail).toHaveBeenCalledWith({
      user: {
        fullname: "Jack",
        email: "jack@example.com",
      },
      booking: expect.objectContaining({
        serviceType,
        date: "2026-06-30",
      }),
    });
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      message: "Service booked successfully",
      emailSent: true,
      emailMessage: "Confirmation email sent.",
    });
  });
});
