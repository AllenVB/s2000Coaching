package com.s2000coaching.service;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

class PlanChangeSummaryTest {

	private static final JsonMapper JSON = JsonMapper.builder().build();

	private static JsonNode json(String text) {
		return JSON.readTree(text.replace('\'', '"'));
	}

	private static String exercise(String name, int sets, String reps, Double kg) {
		return "{'exercise':{'name':'" + name + "'},'setCount':" + sets + ",'reps':'" + reps + "','setReps':[],'targetWeightKg':"
				+ (kg == null ? "null" : kg) + ",'restSeconds':null}";
	}

	@Test
	void shouldListTrainingChangesDayByDay() {
		JsonNode before = json("{'name':'PPL','days':[{'name':'Push','exercises':[" + exercise("Bench", 4, "8", 80.0) + ","
				+ exercise("Fly", 3, "12", null) + "]},{'name':'Leg','exercises':[]}]}");
		JsonNode after = json("{'name':'PPL','days':[{'name':'Push','exercises':[" + exercise("Bench", 4, "8", 82.5) + ","
				+ exercise("Lateral Raise", 3, "15", null) + "]},{'name':'Pull','exercises':[]}]}");

		assertThat(PlanChangeSummary.describe("TRAINING", before, after)).isEqualTo("""
				Planını güncelledim:
				• Push: Bench 4 × 8 · 80 kg → 4 × 8 · 82,5 kg
				• Push: Lateral Raise eklendi (3 × 15)
				• Push: Fly çıkarıldı
				• Yeni gün: Pull
				• Kaldırılan gün: Leg
				Planlarım'dan bakabilirsin; sorun olursa yaz.""");
	}

	@Test
	void shouldTellTheMemberWhenTheKindOfASetChanges() {
		String working = "{'exercise':{'name':'Squat'},'setReps':['15','8','6'],'setTypes':['NORMAL','NORMAL','NORMAL'],'restSeconds':null,'targetWeightKg':null}";
		String marked = "{'exercise':{'name':'Squat'},'setReps':['15','8','6'],'setTypes':['ISINMA','NORMAL','TUKENIS'],'restSeconds':null,'targetWeightKg':null}";
		String text = PlanChangeSummary.describe("TRAINING",
				json("{'name':'P','days':[{'name':'Leg','exercises':[" + working + "]}]}"),
				json("{'name':'P','days':[{'name':'Leg','exercises':[" + marked + "]}]}"));
		assertThat(text).contains("Leg: Squat 15 / 8 / 6 → 15 (ısınma) / 8 / 6 (tükeniş)");
	}

	@Test
	void shouldTellTheMemberAboutADropSetAClusterAndASuperset() {
		String before = "{'exercise':{'name':'Squat'},'setReps':['10','8'],'setTypes':['NORMAL','NORMAL'],'restSeconds':90,'targetWeightKg':null}";
		String after = "{'exercise':{'name':'Squat'},'setReps':['10','8'],'setTypes':['NORMAL','DROP'],'restSeconds':90,'targetWeightKg':null,"
				+ "'drops':[null,{'count':2,'reps':'8-10','percent':20}],'clusters':[{'fromSet':1,'toSet':2,'restSeconds':15,'repStep':-2}],"
				+ "'supersetWithNext':true,'setWeightPercents':[70,null]}";
		String text = PlanChangeSummary.describe("TRAINING",
				json("{'name':'P','days':[{'name':'Leg','exercises':[" + before + "]}]}"),
				json("{'name':'P','days':[{'name':'Leg','exercises':[" + after + "]}]}"));
		assertThat(text).contains("10 / 8 (drop) · 90 sn · ağırlık 1.set %70 · 2.set drop 2×8-10 %20 · küme 1-2 (15 sn) · süper set");
	}

	@Test
	void shouldListNutritionTargetsMealsAndAmounts() {
		JsonNode before = json("{'targetCalories':2400,'waterLiters':3.0,'meals':[{'name':'Sabah','dayType':'TRAINING','items':[{'name':'Yulaf','amount':'60 g'}]},"
				+ "{'name':'Sabah','dayType':'REST','items':[]}]}");
		JsonNode after = json("{'targetCalories':2300,'waterLiters':3,'meals':[{'name':'Sabah','dayType':'TRAINING','items':[{'name':'Yulaf','amount':'50 g'},{'name':'Muz','amount':null}]}]}");

		assertThat(PlanChangeSummary.describe("NUTRITION", before, after)).contains(
				"• Antrenman günü kalori: 2400 kcal → 2300 kcal", "• Sabah: Yulaf 60 g → 50 g", "• Sabah: Muz eklendi",
				"• Kaldırılan öğün: Sabah (dinlenme)").doesNotContain("Su:");
	}

	@Test
	void shouldDescribeCardioAndTheQuietCases() {
		JsonNode before = json("{'sessions':[{'dayLabel':'Pazartesi','activity':'Yürüyüş','durationMinutes':30,'intensity':'HAFIF'}]}");
		JsonNode after = json("{'sessions':[{'dayLabel':'Pazartesi','activity':'Yürüyüş','durationMinutes':40,'intensity':'ORTA'}]}");
		assertThat(PlanChangeSummary.describe("CARDIO", before, after)).contains("• Pazartesi Yürüyüş: 30 dk · hafif → 40 dk · orta");
		assertThat(PlanChangeSummary.describe("CARDIO", after, after)).startsWith("Planını gözden geçirdim");
		assertThat(PlanChangeSummary.describe("CARDIO", null, json("{'name':'Kardiyo Kasım'}"))).startsWith("Yeni planın hazır: \"Kardiyo Kasım\"");
	}
}
