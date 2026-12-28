import { fireEvent, render } from '@testing-library/react-native';
import { RequestCard } from '../RequestCard';
import { CheckupRequest } from '../../types/models';

const sampleRequest: CheckupRequest = {
  id: 'REQ-1001',
  userId: 'USR-1',
  studentName: 'Harvey Lloyd Pagtalunan',
  studentId: '2023-30192',
  boardingHouse: 'Villa Rosa Boarding House (Rm 4)',
  urgency: 'moderate',
  symptoms: ['High Fever', 'Persistent Cough'],
  status: 'pending',
  createdAt: '2026-12-16T08:00:00.000Z',
};

describe('RequestCard component', () => {
  test('renders request ID, symptoms, location, urgency, and handles press', () => {
    const onPress = jest.fn();
    const { getByText, getByTestId } = render(
      <RequestCard item={sampleRequest} onPress={onPress} />
    );

    expect(getByText('REQ-1001')).toBeTruthy();
    expect(getByText('High Fever, Persistent Cough')).toBeTruthy();
    expect(getByText('Location: Villa Rosa Boarding House (Rm 4)')).toBeTruthy();
    expect(getByText('MODERATE URGENCY')).toBeTruthy();

    fireEvent.press(getByTestId('request-card-REQ-1001'));
    expect(onPress).toHaveBeenCalledWith(sampleRequest);
  });
});
