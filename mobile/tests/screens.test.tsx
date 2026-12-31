import { act, fireEvent, render, renderHook, screen } from "@testing-library/react-native";
import { AppState } from "react-native";
import { Home } from "../src/Home";
import { Stops } from "../src/Stops";
import { permission, position } from "../src/Map";
import { useRide, type RideState } from "../src/useRide";
import type { RideApi } from "../src/api";
import type { Group } from "../src/types";

jest.mock("lucide-react-native", () => {
  const Icon = () => null;
  return { ArrowUpRight: Icon, KeyRound: Icon, Plus: Icon, X: Icon, Coffee: Icon, Vote: Icon, MapPin: Icon };
});
jest.mock("../src/Map", () => ({
  PinPicker: () => null, permission: jest.fn(), position: jest.fn(),
}));
jest.mock("react-native-safe-area-context", () => require("react-native-safe-area-context/jest/mock").default);
jest.mock("react-native/Libraries/AppState/AppState", () => ({
  __esModule: true,
  default: { currentState: "active", addEventListener: jest.fn(() => ({ remove: jest.fn() })) },
}));

const button = (name: string) => screen.getByRole("button", { name });

test("joining normalizes a code without requesting GPS", async () => {
  const start = jest.fn();
  await render(<Home start={start} notice="" />);
  await fireEvent.press(button("Join with a code"));
  expect(button("Join ride")).toBeDisabled();
  await fireEvent.changeText(screen.getByLabelText("Your name"), " Meera ");
  await fireEvent.changeText(screen.getByLabelText("Ride code"), "ab12cd34");
  await fireEvent.press(button("Join ride"));
  expect(start).toHaveBeenCalledWith({ name: "Meera", code: "AB12CD34" });
  expect(permission).not.toHaveBeenCalled();
}, 30000);

function ballot(host = false) {
  const group: Partial<Group> = {
    host, breaks: { mine: false, count: 0 },
    poll: {
      id: 7, closed: false, counts: [2, 2], pending: 0, abstained: 1, total: 5,
      tied: true, mine: "abstain", winner: null,
      stops: [{ name: "Gate", lat: 10, lng: 76 }, { name: "Café", lat: 10.005, lng: 76 }],
    },
  };
  return {
    group: group as Group,
    api: { vote: jest.fn(), rest: jest.fn() } as unknown as RideApi,
    state: { lost: false, busy: false, run: (action: () => Promise<void>) => action() } as RideState,
  };
}

test("a rider can revise a vote and request a break independently", async () => {
  const props = ballot();
  await render(<Stops {...props} />);
  expect(screen.queryByText("Close vote")).toBeNull();
  await fireEvent.press(button("Café · 2 votes"));
  expect(props.api.vote).toHaveBeenCalledWith(7, 1);
  await fireEvent.press(button("Request a break"));
  expect(props.api.rest).toHaveBeenCalledWith(true);
});

test("the host cannot close a tie or act on a disconnected poll", async () => {
  const props = ballot(true);
  const { rerender } = await render(<Stops {...props} />);
  expect(button("Close vote")).toBeDisabled();
  await rerender(<Stops {...props} state={{ ...props.state, lost: true }} />);
  expect(button("Café · 2 votes")).toBeDisabled();
  expect(button("Request a break")).toBeDisabled();
  expect(button("Cancel vote")).toBeDisabled();
});

describe("foreground sharing", () => {
  const fix = { lat: 10, lng: 76, captured: 1234, accuracy: 4 };
  beforeEach(() => {
    jest.useFakeTimers();
    jest.mocked(position).mockResolvedValue(fix);
    jest.mocked(permission).mockResolvedValue();
  });
  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
    jest.useRealTimers();
  });
  test("no upload until opt-in, no uploads in background, removal follows the last fix", async () => {
    let release!: () => void;
    const pending = new Promise<void>(resolve => { release = resolve; });
    const api = {
      group: jest.fn().mockResolvedValue({}), stop: jest.fn(),
      fix: jest.fn().mockResolvedValueOnce({}).mockReturnValue(pending),
    } as unknown as RideApi;
    const listen = jest.spyOn(AppState, "addEventListener");
    const exit = jest.fn();
    const { result } = await renderHook(() => useRide(api, exit));
    expect(api.fix).not.toHaveBeenCalled();
    await act(async () => { result.current.toggleSharing(); });
    expect(api.fix).toHaveBeenCalledWith(fix);
    const change = listen.mock.calls.find(([type]) => type === "change")![1] as (state: string) => void;
    await act(async () => { change("background"); });
    await act(async () => { jest.advanceTimersByTime(15000); });
    expect(api.fix).toHaveBeenCalledTimes(1);
    await act(async () => { change("active"); });
    expect(api.fix).toHaveBeenCalledTimes(2);
    await act(async () => { change("background"); });
    await act(async () => { change("active"); });
    expect(api.fix).toHaveBeenCalledTimes(2);
    await act(async () => { result.current.toggleSharing(); });
    expect(api.stop).not.toHaveBeenCalled();
    await act(async () => { release(); });
    expect(api.stop).toHaveBeenCalledTimes(1);
    expect(result.current.sharing).toBe(false);
  });
  test("denied permission leaves location off", async () => {
    jest.mocked(permission).mockRejectedValueOnce(new Error("Location is off."));
    const api = { group: jest.fn().mockResolvedValue({}), fix: jest.fn() } as unknown as RideApi;
    const exit = jest.fn();
    const { result } = await renderHook(() => useRide(api, exit));
    await act(async () => { result.current.toggleSharing(); });
    expect(result.current.error).toBe("Location is off.");
    expect(result.current.sharing).toBe(false);
    expect(api.fix).not.toHaveBeenCalled();
  });
});
