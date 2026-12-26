import 'package:flutter_test/flutter_test.dart';
import 'package:onlinebloodbank/main.dart';

void main() {
  testWidgets('app starts on the BloodConnect onboarding page',
      (WidgetTester tester) async {
    await tester.pumpWidget(const MyApp());

    expect(find.text('BloodConnect'), findsOneWidget);
    expect(find.text('Get started'), findsOneWidget);
  });
}
